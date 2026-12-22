declare module 'pako' {
  export function gzip(bytes: Uint8Array): Uint8Array
  export function ungzip(bytes: Uint8Array): Uint8Array
}
