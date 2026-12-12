import { describe, test, expect } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { quietEmbed } from '../src/build_logic/utils/embeds.js';

describe('quietEmbed', () => {
    test('YouTube, every way it is written, is asked through youtube-nocookie with no share token', () => {
        const want = 'https://www.youtube-nocookie.com/embed/yTI1HoFYbE0';
        expect(quietEmbed('https://www.youtube.com/embed/yTI1HoFYbE0')).toBe(want);
        expect(quietEmbed('https://www.youtube.com/embed/yTI1HoFYbE0?si=Y5SPjyHwREZTAKZV')).toBe(want);
        expect(quietEmbed('https://youtu.be/yTI1HoFYbE0?si=abc')).toBe(want);
        expect(quietEmbed('https://www.youtube.com/watch?v=yTI1HoFYbE0&feature=share&pp=xyz')).toBe(want);
        expect(quietEmbed('https://m.youtube.com/watch?v=yTI1HoFYbE0')).toBe(want);
        expect(quietEmbed('https://www.youtube-nocookie.com/embed/yTI1HoFYbE0')).toBe(want);
    });

    test('a start time is kept, as start=', () => {
        expect(quietEmbed('https://youtu.be/BOUqEqxtUJE?t=797')).toBe('https://www.youtube-nocookie.com/embed/BOUqEqxtUJE?start=797');
        expect(quietEmbed('https://www.youtube.com/watch?v=Y3s9Fu4yu7o&t=49m18s&si=x')).toBe('https://www.youtube-nocookie.com/embed/Y3s9Fu4yu7o?start=2958');
        expect(quietEmbed('https://www.youtube.com/embed/Y3s9Fu4yu7o?start=12&si=x')).toBe('https://www.youtube-nocookie.com/embed/Y3s9Fu4yu7o?start=12');
    });

    test('Spotify, as its embed, with no share token', () => {
        expect(quietEmbed('https://open.spotify.com/artist/2ThESMbZDNeAi02dpZZncE?si=abc')).toBe('https://open.spotify.com/embed/artist/2ThESMbZDNeAi02dpZZncE');
        expect(quietEmbed('https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQC')).toBe('https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');
    });

    test('anything else keeps its address, less the tracking', () => {
        expect(quietEmbed('https://example.com/a?utm_source=x&keep=1')).toBe('https://example.com/a?keep=1');
        expect(quietEmbed('')).toBe('');
        expect(quietEmbed('not a url')).toBe('not a url');
    });
});

describe('our own pages', () => {
    // Everything tracked in git that a page is made from: the data, the templates, the press kit.
    const files = execSync('git ls-files src/data src/sites epk', { encoding: 'utf8' })
        .split('\n')
        .filter((f) => /\.(ya?ml|md|njk|html|js)$/.test(f));

    test('no page embeds youtube.com itself, or carries a share token', () => {
        const offenders = [];
        for (const f of files) {
            const text = fs.readFileSync(path.resolve(f), 'utf8');
            if (/youtube\.com\/embed\//.test(text.replace(/youtube-nocookie\.com/g, ''))) {
                offenders.push(`${f}: youtube.com/embed`);
            }
            if (/(youtube\.com|youtu\.be|spotify\.com)[^\s"'<>)]*[?&]si=/.test(text)) {
                offenders.push(`${f}: si=`);
            }
        }
        expect(offenders).toEqual([]);
    });

    test('no YouTube or Spotify iframe is written into a page; each is made when pressed', () => {
        const offenders = files.filter((f) => /<iframe[^>]+src=["']https:\/\/(www\.)?(youtube(-nocookie)?\.com|open\.spotify\.com)/.test(fs.readFileSync(path.resolve(f), 'utf8')));
        expect(offenders).toEqual([]);
    });
});
