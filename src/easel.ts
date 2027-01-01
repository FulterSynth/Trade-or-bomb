// The canvases pictures are painted on before they go to the graphics chip
// (see Gpu.put). Safari, and every browser on iPhone, keeps a canvas on the
// chip but hands its picture to WebGL by way of the processor: it waits till
// the chip is done and reads all of it back, several milliseconds for each.
// Painted by the processor from the start, the picture is at hand at once.
// Other browsers copy it from chip to chip, and there it is best left so.

/** Whether a browser is one of those, by the name it gives itself. */
export const readsBack = (agent: string): boolean => /AppleWebKit/.test(agent) && !/Chrome|Chromium|Edg\//.test(agent);

/** This browser is one. */
export const READS_BACK = typeof navigator !== 'undefined' && readsBack(navigator.userAgent);
/** How to get the 2D context of such a canvas. */
export const EASEL: CanvasRenderingContext2DSettings = READS_BACK ? { willReadFrequently: true } : {};
