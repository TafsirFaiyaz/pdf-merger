import { describe, expect, it } from 'vitest';
import { PageRangeError, parsePageRanges } from '../server/lib/pageRanges.js';

describe('parsePageRanges', () => {
  it('selects every page when the input is empty or "all"', () => {
    expect(parsePageRanges('', 4)).toEqual([0, 1, 2, 3]);
    expect(parsePageRanges('   ', 3)).toEqual([0, 1, 2]);
    expect(parsePageRanges('all', 2)).toEqual([0, 1]);
    expect(parsePageRanges(null, 2)).toEqual([0, 1]);
  });

  it('parses single pages, ranges and multiple segments', () => {
    expect(parsePageRanges('3', 5)).toEqual([2]);
    expect(parsePageRanges('2-4', 5)).toEqual([1, 2, 3]);
    expect(parsePageRanges('1-2, 5', 5)).toEqual([0, 1, 4]);
    expect(parsePageRanges(' 2 - 3 , 1 ', 5)).toEqual([1, 2, 0]);
  });

  it('supports open-ended ranges', () => {
    expect(parsePageRanges('3-', 5)).toEqual([2, 3, 4]);
    expect(parsePageRanges('-2', 5)).toEqual([0, 1]);
    expect(parsePageRanges('2-, 1', 4)).toEqual([1, 2, 3, 0]);
  });

  it('de-duplicates pages while preserving the first occurrence', () => {
    expect(parsePageRanges('1-3, 2, 1', 4)).toEqual([0, 1, 2]);
  });

  it('rejects page numbers outside the document', () => {
    expect(() => parsePageRanges('0', 3)).toThrow(PageRangeError);
    expect(() => parsePageRanges('4', 3)).toThrow('between 1 and 3');
    expect(() => parsePageRanges('2-9', 3)).toThrow('between 1 and 3');
    expect(() => parsePageRanges('-9', 3)).toThrow('between 1 and 3');
  });

  it('rejects reversed and malformed ranges', () => {
    expect(() => parsePageRanges('4-2', 5)).toThrow('ends before it starts');
    expect(() => parsePageRanges('-', 5)).toThrow('dash');
    expect(() => parsePageRanges('1-2-3', 5)).toThrow('not a valid');
    expect(() => parsePageRanges('1..2', 5)).toThrow('numbers, commas and dashes');
    expect(() => parsePageRanges('one', 5)).toThrow('numbers, commas and dashes');
    expect(() => parsePageRanges(',', 5)).toThrow('Enter a page range');
    expect(() => parsePageRanges('1', 0)).toThrow('no pages');
  });
});
