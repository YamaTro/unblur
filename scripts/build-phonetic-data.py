#!/usr/bin/env python3
"""
Build-time data compiler for Unblur.

1. Compiles the top ~5,000 high-frequency English words from public-domain CMUdict
   into a compact bitmask lookup table (data/phonetic-flags.json):
     bit 0 (1): startsVowel    - first ARPABET phoneme is a vowel
     bit 1 (2): endsConsonant  - last ARPABET phoneme is a consonant
     bit 2 (4): endsClusterTD  - ends in consonant + T/D cluster (elision candidate)
     bit 3 (8): startsH        - starts with HH (weak-form h-dropping candidate)

2. Computes lightweight 96-bar normalized waveform peak arrays for each bundled
   MP3 clip and writes data/clips.json.
"""

import argparse
import json
import math
import os
import re
import struct
import subprocess
import sys

VOWELS = {
    "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER",
    "EY", "IH", "IY", "OW", "OY", "UH", "UW"
}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SRC_DIR = os.path.join(ROOT, "data-src")

# Filter out explicit, adult, profane, and pharmaceutical-spam terms that appear
# in the web-scraped google-10000-english-usa.txt list so the classroom lookup
# table stays clean while still covering 5,000 high-frequency English words.
EXPLICIT_BLOCKLIST = {
    "adipex", "ambien", "anal", "ass", "asshole", "assholes", "babe", "babes",
    "bastard", "bdsm", "bestiality", "bitch", "bitches", "blowjob", "blowjobs",
    "bondage", "boob", "boobs", "booty", "brothel", "bukkake", "bullshit",
    "busty", "butt", "camgirl", "cialis", "clit", "clitoris", "cock", "cocks",
    "cum", "cumshot", "cumshots", "cunt", "dick", "dicke", "dicks", "dildo",
    "dildos", "ejaculation", "erotic", "erotica", "escort", "escorts",
    "faggot", "fetish", "fioricet", "fisting", "fuck", "fucked", "fucker",
    "fucking", "gangbang", "handjob", "hardcore", "hentai", "hooker", "horny",
    "hustler", "hydrocodone", "incest", "kinky", "levitra", "lingerie",
    "lolita", "masturbate", "masturbation", "milf", "milfs", "motherfucker",
    "naked", "naughty", "nigger", "nipple", "nipples", "nude", "nudes",
    "orgasm", "orgasms", "orgy", "orgies", "oxycodone", "panties", "pee",
    "penis", "phentermine", "pimp", "piss", "pissing", "playboy", "porn",
    "porno", "pornos", "pornography", "prostitute", "prostitution", "pussy",
    "rape", "raped", "rapist", "retard", "retarded", "rimjob", "scrotum",
    "sexcam", "sexo", "sexy", "shemale", "shemales", "shit", "shitting",
    "slut", "sluts", "sodomy", "softcore", "spanking", "sperm", "stripper",
    "strippers", "testicle", "testicles", "thong", "thongs", "tits", "titten",
    "titty", "titties", "topless", "tramadol", "tranny", "trannies", "ultram",
    "upskirt", "upskirts", "vagina", "valium", "viagra", "vicodin", "voyeur",
    "voyeurism", "whore", "whores", "xanax", "xxx", "zoophilia"
}

EXTRA_WORDS = [
    "you're", "we're", "they're", "it's", "that's", "what's", "there's",
    "don't", "can't", "won't", "didn't", "doesn't", "wouldn't", "couldn't",
    "shouldn't", "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't",
    "hadn't", "i'm", "i've", "i'll", "i'd", "you've", "you'll", "you'd",
    "we've", "we'll", "we'd", "they've", "they'll", "they'd", "he's", "she's",
    "let's", "gonna", "wanna", "gotta", "kinda", "sorta", "hafta", "outta",
    "curiosity", "prerequisite", "passionate", "ingrained", "facade",
    "transitioned", "architectures", "transformer", "artificial", "intelligence",
    "episodes", "podcasts", "nasa", "instagram", "facebook", "certainly",
    "techniques", "throughout", "visiting", "collection", "wonderful", "agency",
    "latest", "honest", "hour", "hours", "honor", "university", "european",
    "useful", "unique", "unit", "union", "one", "once", "everyone", "someone"
]


def load_cmudict(path):
    entries = {}
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith(";;;"):
                continue
            # Strip inline comments
            if "#" in line:
                line = line.split("#", 1)[0].strip()
            parts = line.split()
            if len(parts) < 2:
                continue
            word = parts[0].lower()
            # Keep primary pronunciation only (skip word(2) variants)
            if "(" in word:
                continue
            phones = [re.sub(r"\d", "", p) for p in parts[1:]]
            entries[word] = phones
    return entries


def compute_flags(phones):
    if not phones:
        return 0
    flags = 0
    first = phones[0]
    last = phones[-1]
    if first in VOWELS:
        flags |= 1  # startsVowel
    # In rhotic English (and linking-R British English), final ER ends in /r/ and links to vowels
    if last not in VOWELS or last == "ER":
        flags |= 2  # endsConsonant
    if len(phones) >= 2 and last in ("T", "D") and phones[-2] not in VOWELS:
        flags |= 4  # endsClusterTD
    if first == "HH":
        flags |= 8  # startsH
    return flags


def build_phonetic_flags(src_dir):
    cmu_path = os.path.join(src_dir, "cmudict.dict")
    freq_path = os.path.join(src_dir, "freq10k.txt")
    missing = [p for p in (cmu_path, freq_path) if not os.path.isfile(p)]
    if missing:
        missing_names = ", ".join(os.path.basename(p) for p in missing)
        print(
            f"Error: Missing build-time source file(s) in {src_dir}: {missing_names}\n"
            "\n"
            "To rebuild data/phonetic-flags.json, place both files in ./data-src\n"
            "(or pass --src-dir <dir> / set UNBLUR_SRC_DIR=<dir>):\n"
            "  1. cmudict.dict — from https://github.com/cmusphinx/cmudict\n"
            "  2. freq10k.txt  — google-10000-english-usa.txt from "
            "https://github.com/first20hours/google-10000-english\n"
            "\n"
            "Note: Pre-compiled data/phonetic-flags.json is already shipped in data/;\n"
            "you do not need to run this script to use Unblur.",
            file=sys.stderr,
        )
        sys.exit(1)

    cmu = load_cmudict(cmu_path)
    selected = []
    seen = set()

    # Prioritize explicit contractions / irregulars / clip vocabulary first
    for w in EXTRA_WORDS:
        if w in cmu and w not in seen and w not in EXPLICIT_BLOCKLIST:
            seen.add(w)
            selected.append(w)

    # Fill up to 5,000 clean words from English frequency list
    with open(freq_path, "r", encoding="utf-8") as f:
        for line in f:
            w = line.strip().lower()
            if not w or w in seen or w in EXPLICIT_BLOCKLIST:
                continue
            if w in cmu:
                seen.add(w)
                selected.append(w)
                if len(selected) >= 5000:
                    break

    buckets = {}
    for w in selected:
        fl = compute_flags(cmu[w])
        key = str(fl)
        buckets.setdefault(key, []).append(w)

    # Sort each bucket for deterministic output and better gzip compression
    packed = {k: " ".join(sorted(v)) for k, v in sorted(buckets.items(), key=lambda kv: int(kv[0]))}
    out = {
        "meta": {
            "source": "CMU Pronouncing Dictionary (Public Domain) filtered by top 5,000 US English words",
            "wordCount": len(selected),
            "bits": {"startsVowel": 1, "endsConsonant": 2, "endsClusterTD": 4, "startsH": 8}
        },
        "buckets": packed
    }
    out_path = os.path.join(ROOT, "data", "phonetic-flags.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"Wrote {out_path}: {len(selected)} words, {size_kb:.1f} KB")


def compute_waveform_peaks(mp3_path, bars=96):
    cmd = [
        "ffmpeg", "-v", "error", "-i", mp3_path,
        "-ac", "1", "-ar", "16000", "-f", "s16le", "-"
    ]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    samples = struct.unpack(f"<{len(raw)//2}h", raw)
    n = len(samples)
    step = max(1, n // bars)
    peaks = []
    for i in range(bars):
        chunk = samples[i * step : min(n, (i + 1) * step)]
        if not chunk:
            peaks.append(0.05)
            continue
        rms = math.sqrt(sum(x * x for x in chunk) / len(chunk)) / 32768.0
        # Gentle power curve so quiet speech stays visually legible
        peaks.append(rms ** 0.65)
    mx = max(peaks) if peaks else 1.0
    if mx <= 0:
        mx = 1.0
    return [round(max(0.06, p / mx), 3) for p in peaks]


def get_duration(mp3_path):
    p = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", mp3_path],
        capture_output=True, text=True, check=True
    )
    return round(float(p.stdout.strip()), 2)


def build_clips_manifest():
    clips = [
        {
            "id": "stem-ai-nasa",
            "title": "How NASA Uses AI & Transformer Models",
            "category": "STEM Mini-Lecture",
            "level": "Natural 172 WPM",
            "speaker": "Kevin Murphy, Chief Science Data Officer, NASA",
            "accent": "General American",
            "wpm": 172,
            "audio": "audio/clip1-stem-ai.mp3",
            "vtt": "audio/clip1-stem-ai.vtt",
            "highlights": ["kind of -> kinda", "what a lot of -> wadda lotta", "used a -> used_a", "years at -> years_at"],
            "license": "Public Domain (U.S. Government Work, NASA Johnson Space Center, HWHAP Ep. 424)",
            "sourceUrl": "https://images.nasa.gov/details/Ep424_AI_at_NASA",
            "summary": "A NASA data scientist explains how agency AI moved from machine learning to transformer architectures."
        },
        {
            "id": "study-curiosity-learning",
            "title": "Curiosity First: How to Study Without Burnout",
            "category": "University & Study Advice",
            "level": "Natural 163 WPM",
            "speaker": "Jonny Kim, NASA Astronaut & Physician",
            "accent": "General American",
            "wpm": 163,
            "audio": "audio/clip2-study-curiosity.mp3",
            "vtt": "audio/clip2-study-curiosity.vtt",
            "highlights": ["going to -> gonna", "have to -> hafta", "what you're -> whatcha", "for a -> fer-a"],
            "license": "Public Domain (U.S. Government Work, NASA Johnson Space Center, HWHAP Ep. 378)",
            "sourceUrl": "https://images.nasa.gov/details/Ep378_Pursuit_of_Lifelong_Learning",
            "summary": "Astronaut and physician Jonny Kim shares candid advice on curiosity, passion, and lifelong learning."
        },
        {
            "id": "academic-nasa-announcement",
            "title": "Science Portal & Podcast Resource Announcement",
            "category": "Academic Announcement",
            "level": "Natural 170 WPM",
            "speaker": "Nilufar Ramji, NASA Johnson Space Center",
            "accent": "General American",
            "wpm": 170,
            "audio": "audio/clip3-campus-announcement.mp3",
            "vtt": "audio/clip3-campus-announcement.vtt",
            "highlights": ["check out -> check_out", "find out -> find_out", "all of the -> all-uv-the", "found at -> found_at"],
            "license": "Public Domain (U.S. Government Work, NASA Johnson Space Center, HWHAP Ep. 424)",
            "sourceUrl": "https://images.nasa.gov/details/Ep424_AI_at_NASA",
            "summary": "Fast-paced institutional announcement directing listeners to web portals, archives, and Q&A channels."
        }
    ]
    for c in clips:
        mp3_path = os.path.join(ROOT, c["audio"])
        c["duration"] = get_duration(mp3_path)
        c["peaks"] = compute_waveform_peaks(mp3_path, bars=96)

    out_path = os.path.join(ROOT, "data", "clips.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"clips": clips}, f, indent=2)
    print(f"Wrote {out_path}: {len(clips)} clips, {os.path.getsize(out_path)/1024:.1f} KB")


def parse_args():
    parser = argparse.ArgumentParser(
        description=(
            "Build-time compiler for Unblur: generates data/phonetic-flags.json "
            "from CMUdict + freq10k.txt and data/clips.json from bundled MP3s."
        )
    )
    parser.add_argument(
        "--src-dir",
        default=os.environ.get("UNBLUR_SRC_DIR", DEFAULT_SRC_DIR),
        help=(
            "Directory containing cmudict.dict and freq10k.txt "
            "(default: $UNBLUR_SRC_DIR or ./data-src)."
        ),
    )
    parser.add_argument(
        "--clips-only",
        action="store_true",
        help="Only regenerate data/clips.json waveform peaks from bundled audio/ MP3s.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    if not args.clips_only:
        build_phonetic_flags(os.path.abspath(args.src_dir))
    build_clips_manifest()
