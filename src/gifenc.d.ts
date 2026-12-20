declare module "gifenc" {
  const codec: {
    GIFEncoder(): {
      writeFrame(
        indices: Uint8Array,
        w: number,
        h: number,
        options: {
          palette: number[][];
          transparent: boolean;
          transparentIndex: number;
          delay: number;
          dispose: number;
          repeat: number;
        },
      ): void;
      finish(): void;
      bytes(): Uint8Array;
    };
  };
  export default codec;
}
