import { useApp } from './app-context';

/** Chart colours for the light or dark theme. */
export function useInk() {
  const { dark } = useApp();
  return dark
    ? { ink: '#f0ebe3', text: '#c9c0b3', grid: '#54483b', panel: '#3a3027', saved: '#7dba5a', savedText: '#98d676', bills: '#8d7d69', everyday: '#c79043', last: '#a3988a', bad: '#ffa59c' }
    : { ink: '#1f1b16', text: '#5f584c', grid: '#ece6dd', panel: '#ffffff', saved: '#4c8c2b', savedText: '#3a721d', bills: '#c9baa4', everyday: '#f1c56c', last: '#9a8f80', bad: '#b02a26' };
}
