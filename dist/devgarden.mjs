import{createRequire}from'module';const require=createRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/gifenc/dist/gifenc.js
var require_gifenc = __commonJS({
  "node_modules/gifenc/dist/gifenc.js"(exports) {
    var __defProp2 = Object.defineProperty;
    var __markAsModule = (target) => __defProp2(target, "__esModule", { value: true });
    var __export = (target, all) => {
      for (var name in all)
        __defProp2(target, name, { get: all[name], enumerable: true });
    };
    __markAsModule(exports);
    __export(exports, {
      GIFEncoder: () => GIFEncoder2,
      applyPalette: () => applyPalette2,
      default: () => src_default,
      nearestColor: () => nearestColor,
      nearestColorIndex: () => nearestColorIndex,
      nearestColorIndexWithDistance: () => nearestColorIndexWithDistance,
      prequantize: () => prequantize,
      quantize: () => quantize2,
      snapColorsToPalette: () => snapColorsToPalette
    });
    var constants_default = {
      signature: "GIF",
      version: "89a",
      trailer: 59,
      extensionIntroducer: 33,
      applicationExtensionLabel: 255,
      graphicControlExtensionLabel: 249,
      imageSeparator: 44,
      signatureSize: 3,
      versionSize: 3,
      globalColorTableFlagMask: 128,
      colorResolutionMask: 112,
      sortFlagMask: 8,
      globalColorTableSizeMask: 7,
      applicationIdentifierSize: 8,
      applicationAuthCodeSize: 3,
      disposalMethodMask: 28,
      userInputFlagMask: 2,
      transparentColorFlagMask: 1,
      localColorTableFlagMask: 128,
      interlaceFlagMask: 64,
      idSortFlagMask: 32,
      localColorTableSizeMask: 7
    };
    function createStream(initialCapacity = 256) {
      let cursor = 0;
      let contents = new Uint8Array(initialCapacity);
      return {
        get buffer() {
          return contents.buffer;
        },
        reset() {
          cursor = 0;
        },
        bytesView() {
          return contents.subarray(0, cursor);
        },
        bytes() {
          return contents.slice(0, cursor);
        },
        writeByte(byte) {
          expand(cursor + 1);
          contents[cursor] = byte;
          cursor++;
        },
        writeBytes(data, offset = 0, byteLength = data.length) {
          expand(cursor + byteLength);
          for (let i = 0; i < byteLength; i++) {
            contents[cursor++] = data[i + offset];
          }
        },
        writeBytesView(data, offset = 0, byteLength = data.byteLength) {
          expand(cursor + byteLength);
          contents.set(data.subarray(offset, offset + byteLength), cursor);
          cursor += byteLength;
        }
      };
      function expand(newCapacity) {
        var prevCapacity = contents.length;
        if (prevCapacity >= newCapacity)
          return;
        var CAPACITY_DOUBLING_MAX = 1024 * 1024;
        newCapacity = Math.max(newCapacity, prevCapacity * (prevCapacity < CAPACITY_DOUBLING_MAX ? 2 : 1.125) >>> 0);
        if (prevCapacity != 0)
          newCapacity = Math.max(newCapacity, 256);
        const oldContents = contents;
        contents = new Uint8Array(newCapacity);
        if (cursor > 0)
          contents.set(oldContents.subarray(0, cursor), 0);
      }
    }
    var BITS = 12;
    var DEFAULT_HSIZE = 5003;
    var MASKS = [
      0,
      1,
      3,
      7,
      15,
      31,
      63,
      127,
      255,
      511,
      1023,
      2047,
      4095,
      8191,
      16383,
      32767,
      65535
    ];
    function lzwEncode(width, height, pixels, colorDepth, outStream = createStream(512), accum = new Uint8Array(256), htab = new Int32Array(DEFAULT_HSIZE), codetab = new Int32Array(DEFAULT_HSIZE)) {
      const hsize = htab.length;
      const initCodeSize = Math.max(2, colorDepth);
      accum.fill(0);
      codetab.fill(0);
      htab.fill(-1);
      let cur_accum = 0;
      let cur_bits = 0;
      const init_bits = initCodeSize + 1;
      const g_init_bits = init_bits;
      let clear_flg = false;
      let n_bits = g_init_bits;
      let maxcode = (1 << n_bits) - 1;
      const ClearCode = 1 << init_bits - 1;
      const EOFCode = ClearCode + 1;
      let free_ent = ClearCode + 2;
      let a_count = 0;
      let ent = pixels[0];
      let hshift = 0;
      for (let fcode = hsize; fcode < 65536; fcode *= 2) {
        ++hshift;
      }
      hshift = 8 - hshift;
      outStream.writeByte(initCodeSize);
      output(ClearCode);
      const length = pixels.length;
      for (let idx = 1; idx < length; idx++) {
        next_block: {
          const c = pixels[idx];
          const fcode = (c << BITS) + ent;
          let i = c << hshift ^ ent;
          if (htab[i] === fcode) {
            ent = codetab[i];
            break next_block;
          }
          const disp = i === 0 ? 1 : hsize - i;
          while (htab[i] >= 0) {
            i -= disp;
            if (i < 0)
              i += hsize;
            if (htab[i] === fcode) {
              ent = codetab[i];
              break next_block;
            }
          }
          output(ent);
          ent = c;
          if (free_ent < 1 << BITS) {
            codetab[i] = free_ent++;
            htab[i] = fcode;
          } else {
            htab.fill(-1);
            free_ent = ClearCode + 2;
            clear_flg = true;
            output(ClearCode);
          }
        }
      }
      output(ent);
      output(EOFCode);
      outStream.writeByte(0);
      return outStream.bytesView();
      function output(code) {
        cur_accum &= MASKS[cur_bits];
        if (cur_bits > 0)
          cur_accum |= code << cur_bits;
        else
          cur_accum = code;
        cur_bits += n_bits;
        while (cur_bits >= 8) {
          accum[a_count++] = cur_accum & 255;
          if (a_count >= 254) {
            outStream.writeByte(a_count);
            outStream.writeBytesView(accum, 0, a_count);
            a_count = 0;
          }
          cur_accum >>= 8;
          cur_bits -= 8;
        }
        if (free_ent > maxcode || clear_flg) {
          if (clear_flg) {
            n_bits = g_init_bits;
            maxcode = (1 << n_bits) - 1;
            clear_flg = false;
          } else {
            ++n_bits;
            maxcode = n_bits === BITS ? 1 << n_bits : (1 << n_bits) - 1;
          }
        }
        if (code == EOFCode) {
          while (cur_bits > 0) {
            accum[a_count++] = cur_accum & 255;
            if (a_count >= 254) {
              outStream.writeByte(a_count);
              outStream.writeBytesView(accum, 0, a_count);
              a_count = 0;
            }
            cur_accum >>= 8;
            cur_bits -= 8;
          }
          if (a_count > 0) {
            outStream.writeByte(a_count);
            outStream.writeBytesView(accum, 0, a_count);
            a_count = 0;
          }
        }
      }
    }
    var lzwEncode_default = lzwEncode;
    function rgb888_to_rgb565(r, g, b) {
      return r << 8 & 63488 | g << 2 & 992 | b >> 3;
    }
    function rgba8888_to_rgba4444(r, g, b, a) {
      return r >> 4 | g & 240 | (b & 240) << 4 | (a & 240) << 8;
    }
    function rgb888_to_rgb444(r, g, b) {
      return r >> 4 << 8 | g & 240 | b >> 4;
    }
    function clamp(value, min, max) {
      return value < min ? min : value > max ? max : value;
    }
    function sqr(value) {
      return value * value;
    }
    function find_nn(bins, idx, hasAlpha) {
      var nn = 0;
      var err = 1e100;
      const bin1 = bins[idx];
      const n1 = bin1.cnt;
      const wa = bin1.ac;
      const wr = bin1.rc;
      const wg = bin1.gc;
      const wb = bin1.bc;
      for (var i = bin1.fw; i != 0; i = bins[i].fw) {
        const bin = bins[i];
        const n2 = bin.cnt;
        const nerr2 = n1 * n2 / (n1 + n2);
        if (nerr2 >= err)
          continue;
        var nerr = 0;
        if (hasAlpha) {
          nerr += nerr2 * sqr(bin.ac - wa);
          if (nerr >= err)
            continue;
        }
        nerr += nerr2 * sqr(bin.rc - wr);
        if (nerr >= err)
          continue;
        nerr += nerr2 * sqr(bin.gc - wg);
        if (nerr >= err)
          continue;
        nerr += nerr2 * sqr(bin.bc - wb);
        if (nerr >= err)
          continue;
        err = nerr;
        nn = i;
      }
      bin1.err = err;
      bin1.nn = nn;
    }
    function create_bin() {
      return {
        ac: 0,
        rc: 0,
        gc: 0,
        bc: 0,
        cnt: 0,
        nn: 0,
        fw: 0,
        bk: 0,
        tm: 0,
        mtm: 0,
        err: 0
      };
    }
    function create_bin_list(data, format) {
      const bincount = format === "rgb444" ? 4096 : 65536;
      const bins = new Array(bincount);
      const size = data.length;
      if (format === "rgba4444") {
        for (let i = 0; i < size; ++i) {
          const color = data[i];
          const a = color >> 24 & 255;
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const index = rgba8888_to_rgba4444(r, g, b, a);
          let bin = index in bins ? bins[index] : bins[index] = create_bin();
          bin.rc += r;
          bin.gc += g;
          bin.bc += b;
          bin.ac += a;
          bin.cnt++;
        }
      } else if (format === "rgb444") {
        for (let i = 0; i < size; ++i) {
          const color = data[i];
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const index = rgb888_to_rgb444(r, g, b);
          let bin = index in bins ? bins[index] : bins[index] = create_bin();
          bin.rc += r;
          bin.gc += g;
          bin.bc += b;
          bin.cnt++;
        }
      } else {
        for (let i = 0; i < size; ++i) {
          const color = data[i];
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const index = rgb888_to_rgb565(r, g, b);
          let bin = index in bins ? bins[index] : bins[index] = create_bin();
          bin.rc += r;
          bin.gc += g;
          bin.bc += b;
          bin.cnt++;
        }
      }
      return bins;
    }
    function quantize2(rgba, maxColors, opts = {}) {
      const {
        format = "rgb565",
        clearAlpha = true,
        clearAlphaColor = 0,
        clearAlphaThreshold = 0,
        oneBitAlpha = false
      } = opts;
      if (!rgba || !rgba.buffer) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      const data = new Uint32Array(rgba.buffer);
      let useSqrt = opts.useSqrt !== false;
      const hasAlpha = format === "rgba4444";
      const bins = create_bin_list(data, format);
      const bincount = bins.length;
      const bincountMinusOne = bincount - 1;
      const heap = new Uint32Array(bincount + 1);
      var maxbins = 0;
      for (var i = 0; i < bincount; ++i) {
        const bin = bins[i];
        if (bin != null) {
          var d = 1 / bin.cnt;
          if (hasAlpha)
            bin.ac *= d;
          bin.rc *= d;
          bin.gc *= d;
          bin.bc *= d;
          bins[maxbins++] = bin;
        }
      }
      if (sqr(maxColors) / maxbins < 0.022) {
        useSqrt = false;
      }
      var i = 0;
      for (; i < maxbins - 1; ++i) {
        bins[i].fw = i + 1;
        bins[i + 1].bk = i;
        if (useSqrt)
          bins[i].cnt = Math.sqrt(bins[i].cnt);
      }
      if (useSqrt)
        bins[i].cnt = Math.sqrt(bins[i].cnt);
      var h, l, l2;
      for (i = 0; i < maxbins; ++i) {
        find_nn(bins, i, false);
        var err = bins[i].err;
        for (l = ++heap[0]; l > 1; l = l2) {
          l2 = l >> 1;
          if (bins[h = heap[l2]].err <= err)
            break;
          heap[l] = h;
        }
        heap[l] = i;
      }
      var extbins = maxbins - maxColors;
      for (i = 0; i < extbins; ) {
        var tb;
        for (; ; ) {
          var b1 = heap[1];
          tb = bins[b1];
          if (tb.tm >= tb.mtm && bins[tb.nn].mtm <= tb.tm)
            break;
          if (tb.mtm == bincountMinusOne)
            b1 = heap[1] = heap[heap[0]--];
          else {
            find_nn(bins, b1, false);
            tb.tm = i;
          }
          var err = bins[b1].err;
          for (l = 1; (l2 = l + l) <= heap[0]; l = l2) {
            if (l2 < heap[0] && bins[heap[l2]].err > bins[heap[l2 + 1]].err)
              l2++;
            if (err <= bins[h = heap[l2]].err)
              break;
            heap[l] = h;
          }
          heap[l] = b1;
        }
        var nb = bins[tb.nn];
        var n1 = tb.cnt;
        var n2 = nb.cnt;
        var d = 1 / (n1 + n2);
        if (hasAlpha)
          tb.ac = d * (n1 * tb.ac + n2 * nb.ac);
        tb.rc = d * (n1 * tb.rc + n2 * nb.rc);
        tb.gc = d * (n1 * tb.gc + n2 * nb.gc);
        tb.bc = d * (n1 * tb.bc + n2 * nb.bc);
        tb.cnt += nb.cnt;
        tb.mtm = ++i;
        bins[nb.bk].fw = nb.fw;
        bins[nb.fw].bk = nb.bk;
        nb.mtm = bincountMinusOne;
      }
      let palette2 = [];
      var k = 0;
      for (i = 0; ; ++k) {
        let r = clamp(Math.round(bins[i].rc), 0, 255);
        let g = clamp(Math.round(bins[i].gc), 0, 255);
        let b = clamp(Math.round(bins[i].bc), 0, 255);
        let a = 255;
        if (hasAlpha) {
          a = clamp(Math.round(bins[i].ac), 0, 255);
          if (oneBitAlpha) {
            const threshold = typeof oneBitAlpha === "number" ? oneBitAlpha : 127;
            a = a <= threshold ? 0 : 255;
          }
          if (clearAlpha && a <= clearAlphaThreshold) {
            r = g = b = clearAlphaColor;
            a = 0;
          }
        }
        const color = hasAlpha ? [r, g, b, a] : [r, g, b];
        const exists = existsInPalette(palette2, color);
        if (!exists)
          palette2.push(color);
        if ((i = bins[i].fw) == 0)
          break;
      }
      return palette2;
    }
    function existsInPalette(palette2, color) {
      for (let i = 0; i < palette2.length; i++) {
        const p = palette2[i];
        let matchesRGB = p[0] === color[0] && p[1] === color[1] && p[2] === color[2];
        let matchesAlpha = p.length >= 4 && color.length >= 4 ? p[3] === color[3] : true;
        if (matchesRGB && matchesAlpha)
          return true;
      }
      return false;
    }
    function euclideanDistanceSquared(a, b) {
      var sum = 0;
      var n;
      for (n = 0; n < a.length; n++) {
        const dx = a[n] - b[n];
        sum += dx * dx;
      }
      return sum;
    }
    function roundStep(byte, step) {
      return step > 1 ? Math.round(byte / step) * step : byte;
    }
    function prequantize(rgba, { roundRGB = 5, roundAlpha = 10, oneBitAlpha = null } = {}) {
      const data = new Uint32Array(rgba.buffer);
      for (let i = 0; i < data.length; i++) {
        const color = data[i];
        let a = color >> 24 & 255;
        let b = color >> 16 & 255;
        let g = color >> 8 & 255;
        let r = color & 255;
        a = roundStep(a, roundAlpha);
        if (oneBitAlpha) {
          const threshold = typeof oneBitAlpha === "number" ? oneBitAlpha : 127;
          a = a <= threshold ? 0 : 255;
        }
        r = roundStep(r, roundRGB);
        g = roundStep(g, roundRGB);
        b = roundStep(b, roundRGB);
        data[i] = a << 24 | b << 16 | g << 8 | r << 0;
      }
    }
    function applyPalette2(rgba, palette2, format = "rgb565") {
      if (!rgba || !rgba.buffer) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      if (palette2.length > 256) {
        throw new Error("applyPalette() only works with 256 colors or less");
      }
      const data = new Uint32Array(rgba.buffer);
      const length = data.length;
      const bincount = format === "rgb444" ? 4096 : 65536;
      const index = new Uint8Array(length);
      const cache2 = new Array(bincount);
      const hasAlpha = format === "rgba4444";
      if (format === "rgba4444") {
        for (let i = 0; i < length; i++) {
          const color = data[i];
          const a = color >> 24 & 255;
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const key = rgba8888_to_rgba4444(r, g, b, a);
          const idx = key in cache2 ? cache2[key] : cache2[key] = nearestColorIndexRGBA(r, g, b, a, palette2);
          index[i] = idx;
        }
      } else {
        const rgb888_to_key = format === "rgb444" ? rgb888_to_rgb444 : rgb888_to_rgb565;
        for (let i = 0; i < length; i++) {
          const color = data[i];
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const key = rgb888_to_key(r, g, b);
          const idx = key in cache2 ? cache2[key] : cache2[key] = nearestColorIndexRGB(r, g, b, palette2);
          index[i] = idx;
        }
      }
      return index;
    }
    function nearestColorIndexRGBA(r, g, b, a, palette2) {
      let k = 0;
      let mindist = 1e100;
      for (let i = 0; i < palette2.length; i++) {
        const px2 = palette2[i];
        const a2 = px2[3];
        let curdist = sqr2(a2 - a);
        if (curdist > mindist)
          continue;
        const r2 = px2[0];
        curdist += sqr2(r2 - r);
        if (curdist > mindist)
          continue;
        const g2 = px2[1];
        curdist += sqr2(g2 - g);
        if (curdist > mindist)
          continue;
        const b2 = px2[2];
        curdist += sqr2(b2 - b);
        if (curdist > mindist)
          continue;
        mindist = curdist;
        k = i;
      }
      return k;
    }
    function nearestColorIndexRGB(r, g, b, palette2) {
      let k = 0;
      let mindist = 1e100;
      for (let i = 0; i < palette2.length; i++) {
        const px2 = palette2[i];
        const r2 = px2[0];
        let curdist = sqr2(r2 - r);
        if (curdist > mindist)
          continue;
        const g2 = px2[1];
        curdist += sqr2(g2 - g);
        if (curdist > mindist)
          continue;
        const b2 = px2[2];
        curdist += sqr2(b2 - b);
        if (curdist > mindist)
          continue;
        mindist = curdist;
        k = i;
      }
      return k;
    }
    function snapColorsToPalette(palette2, knownColors, threshold = 5) {
      if (!palette2.length || !knownColors.length)
        return;
      const paletteRGB = palette2.map((p) => p.slice(0, 3));
      const thresholdSq = threshold * threshold;
      const dim = palette2[0].length;
      for (let i = 0; i < knownColors.length; i++) {
        let color = knownColors[i];
        if (color.length < dim) {
          color = [color[0], color[1], color[2], 255];
        } else if (color.length > dim) {
          color = color.slice(0, 3);
        } else {
          color = color.slice();
        }
        const r = nearestColorIndexWithDistance(paletteRGB, color.slice(0, 3), euclideanDistanceSquared);
        const idx = r[0];
        const distanceSq = r[1];
        if (distanceSq > 0 && distanceSq <= thresholdSq) {
          palette2[idx] = color;
        }
      }
    }
    function sqr2(a) {
      return a * a;
    }
    function nearestColorIndex(colors, pixel, distanceFn = euclideanDistanceSquared) {
      let minDist = Infinity;
      let minDistIndex = -1;
      for (let j = 0; j < colors.length; j++) {
        const paletteColor = colors[j];
        const dist = distanceFn(pixel, paletteColor);
        if (dist < minDist) {
          minDist = dist;
          minDistIndex = j;
        }
      }
      return minDistIndex;
    }
    function nearestColorIndexWithDistance(colors, pixel, distanceFn = euclideanDistanceSquared) {
      let minDist = Infinity;
      let minDistIndex = -1;
      for (let j = 0; j < colors.length; j++) {
        const paletteColor = colors[j];
        const dist = distanceFn(pixel, paletteColor);
        if (dist < minDist) {
          minDist = dist;
          minDistIndex = j;
        }
      }
      return [minDistIndex, minDist];
    }
    function nearestColor(colors, pixel, distanceFn = euclideanDistanceSquared) {
      return colors[nearestColorIndex(colors, pixel, distanceFn)];
    }
    function GIFEncoder2(opt = {}) {
      const { initialCapacity = 4096, auto = true } = opt;
      const stream = createStream(initialCapacity);
      const HSIZE = 5003;
      const accum = new Uint8Array(256);
      const htab = new Int32Array(HSIZE);
      const codetab = new Int32Array(HSIZE);
      let hasInit = false;
      return {
        reset() {
          stream.reset();
          hasInit = false;
        },
        finish() {
          stream.writeByte(constants_default.trailer);
        },
        bytes() {
          return stream.bytes();
        },
        bytesView() {
          return stream.bytesView();
        },
        get buffer() {
          return stream.buffer;
        },
        get stream() {
          return stream;
        },
        writeHeader,
        writeFrame(index, width, height, opts = {}) {
          const {
            transparent = false,
            transparentIndex = 0,
            delay = 0,
            palette: palette2 = null,
            repeat = 0,
            colorDepth = 8,
            dispose = -1
          } = opts;
          let first = false;
          if (auto) {
            if (!hasInit) {
              first = true;
              writeHeader();
              hasInit = true;
            }
          } else {
            first = Boolean(opts.first);
          }
          width = Math.max(0, Math.floor(width));
          height = Math.max(0, Math.floor(height));
          if (first) {
            if (!palette2) {
              throw new Error("First frame must include a { palette } option");
            }
            encodeLogicalScreenDescriptor(stream, width, height, palette2, colorDepth);
            encodeColorTable(stream, palette2);
            if (repeat >= 0) {
              encodeNetscapeExt(stream, repeat);
            }
          }
          const delayTime = Math.round(delay / 10);
          encodeGraphicControlExt(stream, dispose, delayTime, transparent, transparentIndex);
          const useLocalColorTable = Boolean(palette2) && !first;
          encodeImageDescriptor(stream, width, height, useLocalColorTable ? palette2 : null);
          if (useLocalColorTable)
            encodeColorTable(stream, palette2);
          encodePixels(stream, index, width, height, colorDepth, accum, htab, codetab);
        }
      };
      function writeHeader() {
        writeUTFBytes(stream, "GIF89a");
      }
    }
    function encodeGraphicControlExt(stream, dispose, delay, transparent, transparentIndex) {
      stream.writeByte(33);
      stream.writeByte(249);
      stream.writeByte(4);
      if (transparentIndex < 0) {
        transparentIndex = 0;
        transparent = false;
      }
      var transp, disp;
      if (!transparent) {
        transp = 0;
        disp = 0;
      } else {
        transp = 1;
        disp = 2;
      }
      if (dispose >= 0) {
        disp = dispose & 7;
      }
      disp <<= 2;
      const userInput = 0;
      stream.writeByte(0 | disp | userInput | transp);
      writeUInt16(stream, delay);
      stream.writeByte(transparentIndex || 0);
      stream.writeByte(0);
    }
    function encodeLogicalScreenDescriptor(stream, width, height, palette2, colorDepth = 8) {
      const globalColorTableFlag = 1;
      const sortFlag = 0;
      const globalColorTableSize = colorTableSize(palette2.length) - 1;
      const fields = globalColorTableFlag << 7 | colorDepth - 1 << 4 | sortFlag << 3 | globalColorTableSize;
      const backgroundColorIndex = 0;
      const pixelAspectRatio = 0;
      writeUInt16(stream, width);
      writeUInt16(stream, height);
      stream.writeBytes([fields, backgroundColorIndex, pixelAspectRatio]);
    }
    function encodeNetscapeExt(stream, repeat) {
      stream.writeByte(33);
      stream.writeByte(255);
      stream.writeByte(11);
      writeUTFBytes(stream, "NETSCAPE2.0");
      stream.writeByte(3);
      stream.writeByte(1);
      writeUInt16(stream, repeat);
      stream.writeByte(0);
    }
    function encodeColorTable(stream, palette2) {
      const colorTableLength = 1 << colorTableSize(palette2.length);
      for (let i = 0; i < colorTableLength; i++) {
        let color = [0, 0, 0];
        if (i < palette2.length) {
          color = palette2[i];
        }
        stream.writeByte(color[0]);
        stream.writeByte(color[1]);
        stream.writeByte(color[2]);
      }
    }
    function encodeImageDescriptor(stream, width, height, localPalette) {
      stream.writeByte(44);
      writeUInt16(stream, 0);
      writeUInt16(stream, 0);
      writeUInt16(stream, width);
      writeUInt16(stream, height);
      if (localPalette) {
        const interlace = 0;
        const sorted = 0;
        const palSize = colorTableSize(localPalette.length) - 1;
        stream.writeByte(128 | interlace | sorted | 0 | palSize);
      } else {
        stream.writeByte(0);
      }
    }
    function encodePixels(stream, index, width, height, colorDepth = 8, accum, htab, codetab) {
      lzwEncode_default(width, height, index, colorDepth, stream, accum, htab, codetab);
    }
    function writeUInt16(stream, short) {
      stream.writeByte(short & 255);
      stream.writeByte(short >> 8 & 255);
    }
    function writeUTFBytes(stream, text) {
      for (var i = 0; i < text.length; i++) {
        stream.writeByte(text.charCodeAt(i));
      }
    }
    function colorTableSize(length) {
      return Math.max(Math.ceil(Math.log2(length)), 1);
    }
    var src_default = GIFEncoder2;
  }
});

// src/cli/devgarden.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path2 from "node:path";

// src/lib/biomes.ts
var BIOMES = [
  { id: "zen", name: "Zen Grove", languages: ["Python"], species: "oak", grass: 6076474, foliage: 5220410, blossom: 16228804, flowers: [16228804, 16777215, 16765775], glow: 12255177 },
  { id: "crystal", name: "Crystal Garden", languages: ["TypeScript"], species: "crystal", grass: 4173439, foliage: 4830975, blossom: 10217471, flowers: [8378111, 12822271, 16777215], glow: 8382719 },
  { id: "water", name: "Blue Water Garden", languages: ["JavaScript", "CoffeeScript"], species: "willow", grass: 5094234, foliage: 4171913, blossom: 16769902, flowers: [16769902, 7260415, 16777215], glow: 10482943 },
  { id: "autumn", name: "Autumn Woods", languages: ["Rust", "Zig"], species: "maple", grass: 9416250, foliage: 14705962, blossom: 16757820, flowers: [16747068, 16765503, 14238507], glow: 16761707 },
  { id: "mystic", name: "Mystic Garden", languages: ["AI/ML", "Jupyter Notebook", "R", "Julia"], species: "mystic", grass: 4037230, foliage: 10116351, blossom: 16743136, flowers: [13073919, 16743136, 8057087], glow: 13933567 },
  { id: "forest", name: "Gopher Forest", languages: ["Go", "Shell", "Dockerfile", "HCL", "Nix"], species: "pine", grass: 4168252, foliage: 3115594, blossom: 14217376, flowers: [16777215, 10541311, 16773258], glow: 13238192 },
  { id: "highland", name: "Coffee Highlands", languages: ["Java", "Kotlin", "Scala", "Groovy", "Clojure"], species: "oak", grass: 8038460, foliage: 6134318, blossom: 16764787, flowers: [16764787, 16752235, 16777215], glow: 16769441 },
  { id: "iron", name: "Ironwood Ridge", languages: ["C", "C++", "C#", "Assembly", "Objective-C"], species: "pine", grass: 5937770, foliage: 3964778, blossom: 12116223, flowers: [12116223, 16777215, 10467327], glow: 12116223 },
  { id: "rose", name: "Ruby Rose Garden", languages: ["Ruby", "Elixir", "PHP", "Erlang", "Crystal"], species: "cherry", grass: 5812296, foliage: 5217850, blossom: 16735610, flowers: [16735610, 16752309, 16777215], glow: 16753590 },
  { id: "bloom", name: "Bloom Meadow", languages: ["HTML", "CSS", "SCSS", "Vue", "Svelte", "Astro", "Dart", "Swift", "MDX"], species: "cherry", grass: 6470986, foliage: 5417020, blossom: 16754384, flowers: [16754384, 16773242, 10930431], glow: 16762598 }
];
var MEADOW = {
  id: "meadow",
  name: "Classic Meadow",
  languages: [],
  species: "oak",
  grass: 6076474,
  foliage: 4955700,
  blossom: 16777215,
  flowers: [16777215, 16769902, 16752324],
  glow: 16774064
};
function biomeFor(language) {
  if (!language) return MEADOW;
  return BIOMES.find((b) => b.languages.includes(language)) ?? MEADOW;
}
var biomeById = (id) => BIOMES.find((b) => b.id === id) ?? MEADOW;
var THEMES = [
  { id: "classic", name: "Classic", skyTop: 6272232, skyBottom: 13036799, amount: 0, water: 3840992, glow: 16771488, petals: null, neon: false },
  { id: "cherry", name: "Cherry Blossom", skyTop: 15771848, skyBottom: 16770287, foliage: 16752328, blossom: 16762078, amount: 0.65, water: 5944552, glow: 16765158, petals: 16758998, neon: false },
  { id: "cyber", name: "Cyber Garden", skyTop: 1182266, skyBottom: 3807850, foliage: 2285776, grass: 1731178, blossom: 16732120, amount: 0.6, water: 2113791, glow: 4190463, petals: null, neon: true },
  { id: "forest", name: "Forest", skyTop: 7319194, skyBottom: 13363400, foliage: 2059828, grass: 3836468, amount: 0.55, water: 3115658, glow: 14221232, petals: null, neon: false },
  { id: "autumn", name: "Autumn", skyTop: 15245408, skyBottom: 16769200, foliage: 14706730, grass: 10135610, blossom: 16757820, amount: 0.65, water: 4885184, glow: 16761707, petals: 15234094, neon: false },
  { id: "fantasy", name: "Fantasy", skyTop: 4860554, skyBottom: 11832040, foliage: 10902783, grass: 3844234, blossom: 16743136, amount: 0.55, water: 6970111, glow: 14723327, petals: 15120639, neon: false }
];
var themeById = (id) => THEMES.find((t) => t.id === id) ?? THEMES[0];
var mix = (a, b, t) => {
  const r = (a >> 16 & 255) + ((b >> 16 & 255) - (a >> 16 & 255)) * t;
  const g = (a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * t;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * t;
  return Math.round(r) << 16 | Math.round(g) << 8 | Math.round(bl);
};
var shade = (c, f) => f > 1 ? mix(c, 16777215, Math.min(1, f - 1)) : mix(0, c, Math.max(0, f));
var ramp = (c) => [
  mix(shade(c, 0.45), 1714762, 0.25),
  mix(shade(c, 0.7), 1718858, 0.12),
  c,
  mix(shade(c, 1.18), 16773280, 0.12),
  mix(shade(c, 1.4), 16775376, 0.2)
];
var cache = /* @__PURE__ */ new Map();
function palette(biome, theme) {
  const key = biome.id + theme.id;
  let p = cache.get(key);
  if (!p) {
    const m = (c, o) => o ? mix(c, o, theme.amount) : c;
    p = {
      grass: ramp(m(biome.grass, theme.grass)),
      foliage: ramp(m(biome.foliage, theme.foliage)),
      blossom: ramp(m(biome.blossom, theme.blossom)),
      flowers: biome.flowers.map((f) => m(f, theme.blossom && theme.amount > 0.5 ? theme.blossom : void 0)),
      glow: theme.neon ? theme.glow : mix(biome.glow, theme.glow, 0.3),
      species: theme.id === "cherry" && biome.species !== "crystal" && biome.species !== "mystic" ? "cherry" : biome.species
    };
    cache.set(key, p);
  }
  return p;
}

// src/lib/github.ts
var GitHubError = class extends Error {
  constructor(message, status, resetAt) {
    super(message);
    this.status = status;
    this.resetAt = resetAt;
  }
  status;
  resetAt;
};
var USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
var API = "https://api.github.com";
var MAX_REPO_PAGES = 3;
var RELEASE_CHECKS_ANON = 6;
var RELEASE_CHECKS_AUTH = 30;
function headers() {
  const h = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "DevGarden"
  };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}
async function send(url, init) {
  try {
    return await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(15e3) });
  } catch {
    throw new GitHubError("GitHub didn't respond. Try again shortly.", 504);
  }
}
async function gh(path3, signal) {
  const res = await send(`${API}${path3}`, { headers: headers(), cache: "no-store", signal });
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    const reset = res.headers.get("x-ratelimit-reset");
    if (remaining === "0" || res.status === 429) {
      throw new GitHubError(
        "GitHub API rate limit reached. Try again later" + (process.env.GITHUB_TOKEN ? "." : " (the server has no GITHUB_TOKEN configured)."),
        429,
        reset ? new Date(Number(reset) * 1e3).toISOString() : void 0
      );
    }
  }
  return res;
}
async function ghJson(path3, signal) {
  const res = await gh(path3, signal);
  if (!res.ok) throw new GitHubError(`GitHub request failed (${res.status}) for ${path3}`, res.status);
  return res.json();
}
async function optional(notes, what, fn) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof GitHubError && e.status === 429) notes.push(`${what}: rate limited, shown as unavailable.`);
    else notes.push(`${what}: unavailable.`);
    return null;
  }
}
async function searchCount(q) {
  const r = await ghJson(
    `/search/issues?q=${encodeURIComponent(q)}&per_page=100&sort=updated`
  );
  return { total: r.total_count, items: r.items };
}
async function releaseCount(owner, repo) {
  const res = await gh(`/repos/${owner}/${repo}/releases?per_page=1`);
  if (!res.ok) throw new GitHubError("releases", res.status);
  const link = res.headers.get("link");
  const last = link?.match(/[?&]page=(\d+)>;\s*rel="last"/);
  if (last) return Number(last[1]);
  const body = await res.json();
  return body.length;
}
function streaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let longest = 0, run = 0, active = 0;
  let prev = null;
  for (const d of sorted) {
    const t = Date.parse(d.date + "T00:00:00Z") / 864e5;
    if (d.count > 0) {
      active++;
      run = prev !== null && t - prev === 1 ? run + 1 : 1;
      prev = t;
      longest = Math.max(longest, run);
    }
  }
  const today = Math.floor(Date.now() / 864e5);
  const activeSet = new Set(sorted.filter((d) => d.count > 0).map((d) => Date.parse(d.date + "T00:00:00Z") / 864e5));
  let current = 0;
  let cursor = activeSet.has(today) ? today : today - 1;
  while (activeSet.has(cursor)) {
    current++;
    cursor--;
  }
  const last = sorted.filter((d) => d.count > 0).at(-1)?.date ?? null;
  return { active, longest, current, last };
}
async function calendarFromGraphQL(login) {
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
  const res = await send(`${API}/graphql`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login } }),
    cache: "no-store"
  });
  if (!res.ok) throw new GitHubError("graphql", res.status);
  const json = await res.json();
  const weeks = json.data?.user?.contributionsCollection.contributionCalendar.weeks;
  if (!weeks) throw new GitHubError("graphql: no calendar", 502);
  return weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));
}
async function calendarFromProfile(login) {
  const res = await send(`https://github.com/users/${login}/contributions`, { headers: { "User-Agent": "DevGarden" }, cache: "no-store" });
  if (!res.ok) throw new GitHubError("contributions page", res.status);
  return parseContributionsHTML(await res.text());
}
function parseContributionsHTML(html) {
  const dates = /* @__PURE__ */ new Map();
  for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*?id="(contribution-day-component-[\d-]+)"/g)) dates.set(m[2], m[1]);
  const days = [];
  for (const m of html.matchAll(/for="(contribution-day-component-[\d-]+)"[^>]*>\s*(No|\d[\d,]*) contributions?/g)) {
    const date = dates.get(m[1]);
    if (date) days.push({ date, count: m[2] === "No" ? 0 : Number(m[2].replace(/,/g, "")) });
  }
  if (days.length < 300) throw new GitHubError("contributions page: unexpected format", 502);
  return days;
}
async function commitsFromGraphQL(login, createdAt) {
  const first = new Date(createdAt).getUTCFullYear(), now = (/* @__PURE__ */ new Date()).getUTCFullYear();
  const parts = [];
  for (let y = first; y <= now; y++)
    parts.push(`y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { totalCommitContributions }`);
  const res = await send(`${API}/graphql`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ query: `query($login:String!){user(login:$login){${parts.join(" ")}}}`, variables: { login } }),
    cache: "no-store"
  });
  if (!res.ok) throw new GitHubError("graphql", res.status);
  const json = await res.json();
  if (!json.data?.user) throw new GitHubError("graphql: no user", 502);
  return Object.values(json.data.user).reduce((n, y) => n + y.totalCommitContributions, 0);
}
async function calendarFromEvents(login) {
  const days = /* @__PURE__ */ new Map();
  for (let page = 1; page <= 3; page++) {
    const events = await ghJson(`/users/${login}/events/public?per_page=100&page=${page}`);
    for (const e of events) {
      const d = e.created_at.slice(0, 10);
      days.set(d, (days.get(d) ?? 0) + 1);
    }
    if (events.length < 100) break;
  }
  return [...days].map(([date, count]) => ({ date, count }));
}
var AI_TOPICS = /* @__PURE__ */ new Set([
  "machine-learning",
  "deep-learning",
  "ai",
  "artificial-intelligence",
  "ml",
  "llm",
  "llms",
  "nlp",
  "pytorch",
  "tensorflow",
  "neural-network",
  "computer-vision",
  "transformers",
  "generative-ai",
  "rag"
]);
var isAiRepo = (r) => r.language === "Jupyter Notebook" || r.topics.some((t) => AI_TOPICS.has(t));
async function fetchGitHubActivity(username) {
  if (!USERNAME_RE.test(username)) throw new GitHubError("That is not a valid GitHub username.", 400);
  const authenticated = Boolean(process.env.GITHUB_TOKEN);
  const notes = [];
  const userRes = await gh(`/users/${username}`);
  if (userRes.status === 404) throw new GitHubError(`No GitHub user named \u201C${username}\u201D.`, 404);
  if (!userRes.ok) throw new GitHubError(`GitHub returned ${userRes.status}.`, 502);
  const user = await userRes.json();
  const login = user.login;
  const raw = [];
  for (let page = 1; page <= MAX_REPO_PAGES; page++) {
    const kind = user.type === "Organization" ? "orgs" : "users";
    const batch = await ghJson(`/${kind}/${login}/repos?type=owner&per_page=100&sort=pushed&page=${page}`);
    raw.push(...batch);
    if (batch.length < 100) break;
    if (page === MAX_REPO_PAGES) notes.push(`Only the ${raw.length} most recently pushed repositories were analysed.`);
  }
  const repos = raw.filter((r) => !r.fork).map((r) => ({
    name: r.name,
    url: r.html_url,
    description: r.description,
    stars: r.stargazers_count,
    forks: r.forks_count,
    language: r.language,
    topics: r.topics ?? [],
    sizeKb: r.size,
    createdAt: r.created_at,
    pushedAt: r.pushed_at,
    archived: r.archived,
    releases: null
  }));
  const budget = authenticated ? RELEASE_CHECKS_AUTH : RELEASE_CHECKS_ANON;
  const toCheck = [...repos].sort((a, b) => b.stars - a.stars || b.pushedAt.localeCompare(a.pushedAt)).slice(0, budget);
  const getDays = async () => {
    if (authenticated) {
      const d2 = await optional(notes, "Contribution calendar", () => calendarFromGraphQL(login));
      if (d2) return ["contribution-calendar-1y", d2];
    }
    if (user.type !== "Organization") {
      const d2 = await optional(notes, "Contribution graph", () => calendarFromProfile(login));
      if (d2) return ["contribution-calendar-1y", d2];
    }
    const d = await optional(notes, "Public events", () => calendarFromEvents(login));
    if (!d) return ["unavailable", null];
    notes.push("Consistency is based on the last 90 days of public events (configure GITHUB_TOKEN for the full contribution calendar).");
    return ["public-events-90d", d];
  };
  const [, commits, merged, external, [calendar, days]] = await Promise.all([
    Promise.all(toCheck.map(async (r) => {
      r.releases = await optional(notes, `Releases for ${r.name}`, () => releaseCount(login, r.name));
    })),
    optional(notes, "Commit count", async () => {
      if (authenticated) {
        const n = await commitsFromGraphQL(login, user.created_at).catch(() => null);
        if (n !== null) return [n, "all-time"];
      }
      const r = await ghJson(`/search/commits?q=${encodeURIComponent(`author:${login} user:${login}`)}&per_page=1`);
      return [r.total_count, "own-repos"];
    }),
    optional(notes, "Merged PRs", () => searchCount(`author:${login} type:pr is:merged`)),
    optional(notes, "External merged PRs", () => searchCount(`author:${login} type:pr is:merged -user:${login}`)),
    getDays()
  ]);
  if (commits?.[1] === "own-repos") notes.push("Commits counted in your own repositories (configure GITHUB_TOKEN for all-time commits across GitHub, matching your contribution graph).");
  if (repos.length > toCheck.length) notes.push(`Releases were checked on the top ${toCheck.length} repositories.`);
  const collaborationRepos = external ? [...new Set(external.items.map((i) => i.repository_url.replace(`${API}/repos/`, "")))] : null;
  const s = days ? streaks(days) : null;
  const langMap = /* @__PURE__ */ new Map();
  for (const r of repos) {
    const lang = isAiRepo(r) ? "AI/ML" : r.language;
    if (!lang) continue;
    const e = langMap.get(lang) ?? { repos: 0, sizeKb: 0 };
    e.repos++;
    e.sizeKb += r.sizeKb;
    langMap.set(lang, e);
  }
  const languages = [...langMap].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.repos - a.repos || b.sizeKb - a.sizeKb);
  const checkedReleases = toCheck.filter((r) => r.releases !== null);
  return {
    login,
    name: user.name,
    avatarUrl: user.avatar_url,
    htmlUrl: user.html_url,
    accountType: user.type === "Organization" ? "Organization" : "User",
    accountCreatedAt: user.created_at,
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    repos,
    totals: {
      ownedRepos: repos.length,
      publicRepos: user.public_repos,
      forkRepos: raw.filter((r) => r.fork).length,
      contributionsLastYear: days && calendar === "contribution-calendar-1y" ? days.reduce((n, d) => n + d.count, 0) : null,
      commitsScope: commits?.[1],
      ownStars: repos.reduce((n, r) => n + r.stars, 0),
      commits: commits?.[0] ?? null,
      mergedPRs: merged?.total ?? null,
      externalMergedPRs: external?.total ?? null,
      collaborationRepos,
      releases: checkedReleases.length ? checkedReleases.reduce((n, r) => n + (r.releases ?? 0), 0) : null,
      activeDays: s?.active ?? null,
      longestStreak: s?.longest ?? null,
      currentStreak: s?.current ?? null,
      lastActiveDate: s?.last ?? null,
      languages
    },
    coverage: { calendar, releasesCheckedRepos: checkedReleases.length, authenticated, notes }
  };
}

// src/lib/image.ts
var import_gifenc = __toESM(require_gifenc());

// src/lib/render/pixel.ts
var PixelBuffer = class {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
    this.ids = new Uint16Array(w * h);
  }
  w;
  h;
  data;
  /** Per-pixel object id (0 = none) for pixel-perfect click picking. */
  ids;
  id = 0;
  px(x, y, c, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const p = y * this.w + x;
    const i = p * 4;
    const d = this.data;
    if (a >= 1) {
      d[i] = c >> 16 & 255;
      d[i + 1] = c >> 8 & 255;
      d[i + 2] = c & 255;
      d[i + 3] = 255;
    } else if (a > 0) {
      d[i] += ((c >> 16 & 255) - d[i]) * a;
      d[i + 1] += ((c >> 8 & 255) - d[i + 1]) * a;
      d[i + 2] += ((c & 255) - d[i + 2]) * a;
      d[i + 3] = 255;
    }
    if (this.id && a >= 0.5) this.ids[p] = this.id;
  }
  rect(x, y, w, h, c, a = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a);
  }
  hline(x0, x1, y, c, a = 1) {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) this.px(x, y, c, a);
  }
  line(x0, y0, x1, y1, c, a = 1) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (; ; ) {
      this.px(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }
  ellipse(cx, cy, rx, ry, c, a = 1) {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - y * y / (ry * ry + 0.01))));
      this.hline(cx - w, cx + w, cy + y, c, a);
    }
  }
  /** Additive light. Does not affect picking. */
  glow(cx, cy, r, c, k = 1) {
    const id = this.id;
    this.id = 0;
    const cr = c >> 16 & 255, cg = c >> 8 & 255, cb = c & 255;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      if (y < 0 || y >= this.h) continue;
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (x < 0 || x >= this.w) continue;
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d >= 1) continue;
        const f = Math.ceil((1 - d) * (1 - d) * 4) / 4 * k * 0.5;
        const i = (y * this.w + x) * 4;
        this.data[i] += cr * f;
        this.data[i + 1] += cg * f;
        this.data[i + 2] += cb * f;
      }
    }
    this.id = id;
  }
  copyFrom(src) {
    this.data.set(src.data);
    this.ids.set(src.ids);
  }
  /** Multiply the whole image by a tint (day/night lighting). */
  tint(r, g, b) {
    const d = this.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] *= r;
      d[i + 1] *= g;
      d[i + 2] *= b;
    }
  }
};
function hash(...n) {
  let h = 2166136261;
  for (const v of n) {
    h ^= Math.floor(v * 1e3) | 0;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 1540483477);
  }
  return ((h ^ h >>> 15) >>> 0) / 4294967296;
}
var strHash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0;
  return (h >>> 0) % 1e5;
};

// src/lib/garden.ts
var GRID = 20;
var W = 576;
var H = 256;
var OX = 288;
var OY = 66;
var DEPTH = 12;
var iso = (gx, gy) => ({ x: OX + (gx - gy) * 8, y: OY + (gx + gy) * 4 });
var C = GRID / 2;
var POND_TILES = [0, 1, 3, 5, 8, 11, 14];
function buildLayout(p, username) {
  let extra = 0;
  for (; ; ) {
    const l = layoutWith(p, username, extra);
    const placed = new Set(l.placements.map((x) => x.obj));
    if (p.objects.every((o) => placed.has(o)) || l.land.length >= GRID * GRID - 40) return l;
    extra += 12;
  }
}
function layoutWith(p, username, extra) {
  const seed = strHash(username.toLowerCase());
  const tiles = Array(GRID * GRID).fill(null);
  const at = (x, y) => x < 0 || y < 0 || x >= GRID || y >= GRID ? null : tiles[y * GRID + x];
  const needTiles = p.objects.filter((o) => o.kind !== "grass" && o.kind !== "pond").length;
  const pondTiles = POND_TILES[p.objects.find((o) => o.kind === "pond")?.stage ?? 0];
  const want = Math.min(GRID * GRID - 40, Math.max(26, Math.round(10 + needTiles * 1.3 + pondTiles + p.sections.length * 3 + p.stage * 4) + extra));
  const order = [];
  for (let gy = 0; gy < GRID; gy++)
    for (let gx = 0; gx < GRID; gx++) {
      const d = Math.hypot(gx + 0.5 - C, gy + 0.5 - C) + hash(seed, gx, gy) * 1.8;
      if (gx > 0 && gy > 0 && gx < GRID - 1 && gy < GRID - 1) order.push({ gx, gy, d });
    }
  order.sort((a, b) => a.d - b.d);
  for (const o of order.slice(0, want)) tiles[o.gy * GRID + o.gx] = { gx: o.gx, gy: o.gy, kind: "grass", biome: p.mainBiome, edge: false };
  const land = tiles.filter(Boolean);
  const radius = Math.sqrt(want / Math.PI);
  const anchors = p.sections.map((s, i) => {
    const ang = i * 2.39996 + seed % 628 / 100;
    const r = Math.min(radius - 1.5, 2.6 + Math.sqrt(i + 1) * 1.3);
    let best = land[0], bd = Infinity;
    const tx = C + Math.cos(ang) * r, ty = C + Math.sin(ang) * r;
    for (const t of land) {
      const d = Math.hypot(t.gx + 0.5 - tx, t.gy + 0.5 - ty);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return { ...s, gx: best.gx, gy: best.gy };
  });
  for (const t of land) {
    if (Math.hypot(t.gx + 0.5 - C, t.gy + 0.5 - C) < 2.2 || !anchors.length) continue;
    let bd = Infinity;
    for (const a of anchors) {
      const d = Math.hypot(t.gx - a.gx, t.gy - a.gy) + hash(seed, t.gx * 3, t.gy * 7) * 0.8;
      if (d < bd) {
        bd = d;
        t.biome = a.biome;
      }
    }
  }
  for (const t of land) t.edge = !at(t.gx + 1, t.gy) || !at(t.gx, t.gy + 1) || !at(t.gx - 1, t.gy) || !at(t.gx, t.gy - 1);
  const pondObj = p.objects.find((o) => o.kind === "pond");
  const pond = [];
  if (pondObj) {
    const pc = { x: C + 2.5, y: C - 1.5 };
    const cands = land.filter((t) => !t.edge && [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]].every(([dx, dy]) => at(t.gx + dx, t.gy + dy))).map((t) => ({ t, d: Math.hypot(t.gx - pc.x, t.gy - pc.y) + hash(seed, t.gx, t.gy, 9) * 0.6 })).sort((a, b) => a.d - b.d);
    for (const c of cands.slice(0, POND_TILES[pondObj.stage])) {
      c.t.kind = "water";
      pond.push(c.t);
    }
  }
  if (p.stage >= 3) {
    for (const a of anchors) {
      let x = Math.round(C), y = Math.round(C);
      while (x !== a.gx || y !== a.gy) {
        if (x !== a.gx && (y === a.gy || hash(seed, x, y, 5) < 0.5)) x += Math.sign(a.gx - x);
        else y += Math.sign(a.gy - y);
        const t = at(x, y);
        if (t && t.kind === "grass" && !(x === a.gx && y === a.gy)) t.kind = "path";
      }
    }
  }
  const used = /* @__PURE__ */ new Set();
  const key = (x, y) => y * GRID + x;
  const free = (t) => t.kind === "grass" && !used.has(key(t.gx, t.gy));
  const claim = (t, r = 0) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) used.add(key(t.gx + dx, t.gy + dy));
  };
  const nearest = (x, y, ok = free) => {
    let best = null, bd = Infinity;
    for (const t of land) {
      if (!ok(t)) continue;
      const d = Math.hypot(t.gx - x, t.gy - y) + hash(seed, t.gx, t.gy, 2) * 0.3;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  };
  const placements = [];
  const place = (obj, t, r = 0) => {
    if (!t) return;
    claim(t, r);
    const s = iso(t.gx, t.gy);
    placements.push({ obj, gx: t.gx, gy: t.gy, x: s.x, y: s.y + 4, seed: hash(seed, t.gx, t.gy, strHash(obj.id)), index: 0 });
  };
  const byKind = (k) => p.objects.filter((o) => o.kind === k);
  const heart = byKind("heartTree")[0];
  const core = nearest(C - 0.5, C - 0.5);
  if (heart) place(heart, core, 1);
  else claim(core, 1);
  for (const o of byKind("repoTree")) {
    const a = anchors.find((x) => `repo:${x.repo}` === o.id);
    place(o, a ? nearest(a.gx, a.gy) : nearest(C + 4, C + 4), o.stage >= 4 ? 1 : 0);
  }
  const spots = [
    ["gazebo", C - 3, C + 2, 1],
    ["fountain", C + 1, C + 3, 0],
    ["shrine", C - 3, C - 3, 0],
    ["board", C + 3, C + 3, 0]
  ];
  for (const [k, x, y, r] of spots) for (const o of byKind(k)) place(o, nearest(x, y), r);
  const bridge2 = byKind("bridge")[0];
  if (bridge2 && pond.length) {
    const cx = pond.reduce((n, t) => n + t.gx, 0) / pond.length;
    const cy = pond.reduce((n, t) => n + t.gy, 0) / pond.length;
    place(bridge2, nearest(cx, cy, (t) => t.kind === "water"));
  }
  if (pondObj && pond.length) {
    const back = [...pond].sort((a, b) => a.gx + a.gy - (b.gx + b.gy))[0];
    const s = iso(back.gx, back.gy);
    placements.push({ obj: pondObj, gx: back.gx, gy: back.gy, x: s.x, y: s.y + 4, seed, index: 0 });
  }
  const pondC = pond[0] ?? core;
  byKind("bench").forEach((o, i) => place(o, nearest(pondC.gx + Math.cos(i * 1.4) * 2.5, pondC.gy + Math.sin(i * 1.4) * 2.5)));
  const paths = land.filter((t) => t.kind === "path");
  byKind("lantern").forEach((o, i) => {
    const pt = paths[Math.floor((i + 0.5) * (paths.length / Math.max(1, byKind("lantern").length)))];
    place(o, pt ? nearest(pt.gx + 0.6, pt.gy - 0.6) : nearest(C + Math.cos(i * 2.1) * 3, C + Math.sin(i * 2.1) * 3));
  });
  byKind("collectible").forEach((o, i) => place(o, nearest(C + Math.cos(i * 1.05 + 0.4) * 2.2, C + Math.sin(i * 1.05 + 0.4) * 2.2)));
  const scatter = land.filter(free).sort((a, b) => hash(seed, a.gx, a.gy, 77) - hash(seed, b.gx, b.gy, 77));
  let si = 0;
  for (const k of ["rock", "bush", "flower"])
    for (const o of byKind(k)) {
      while (si < scatter.length && !free(scatter[si])) si++;
      if (si < scatter.length) place(o, scatter[si++]);
    }
  for (const o of p.objects) if (!placements.some((pl) => pl.obj === o) && o.kind !== "grass" && o.kind !== "pond") place(o, nearest(C + 5, C - 5));
  const grass = byKind("grass")[0];
  if (grass) placements.push({ obj: grass, gx: -1, gy: -1, x: 0, y: 0, seed, index: 0 });
  placements.sort((a, b) => a.gx + a.gy - (b.gx + b.gy) || a.x - b.x);
  placements.forEach((pl, i) => pl.index = i + 1);
  return { seed, tiles, land, placements, pond, stage: p.stage };
}

// src/lib/png.ts
import { crc32, deflateSync } from "node:zlib";
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(b, scale = 1) {
  const w = b.w * scale, h = b.h * scale;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    raw[row] = 0;
    const sy = Math.floor(y / scale);
    for (let x = 0; x < w; x++) {
      const i = (sy * b.w + Math.floor(x / scale)) * 4;
      const o = row + 1 + x * 3;
      raw[o] = b.data[i];
      raw[o + 1] = b.data[i + 1];
      raw[o + 2] = b.data[i + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

// src/lib/render/sprites.ts
var WOOD = [3810324, 5913120, 8015402, 10119738, 12094034];
var STONE = [4080720, 6055024, 8292244, 10726584, 13160666];
var GOLD = [6965776, 10514456, 14198064, 15912794, 16773288];
var RED = [5902352, 9051164, 12595242, 14702652, 16747104];
var LAMP = 16765803;
var sway = (c, seed, amp = 1, speed = 1.3) => c.motion ? Math.sin(c.t * speed + seed * 40) * amp : 0;
var blink = (c, seed, speed = 3) => c.motion ? Math.sin(c.t * speed + seed * 31) > 0.6 : hash(seed) > 0.6;
function shadow(b, x, y, rx) {
  const id = b.id;
  b.id = 0;
  b.ellipse(x, y, rx, Math.max(1, Math.round(rx / 2)), 1057804, 0.28);
  b.id = id;
}
function foliage(b, cx, cy, rx, ry, r, seed, sw = 0) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  for (let y = -ry; y <= ry; y++) {
    const ox = Math.round(sw * (ry - y) / (2 * ry));
    for (let x = -rx; x <= rx; x++) {
      const nd = x * x / (rx * rx) + y * y / (ry * ry);
      const n = hash(seed, x, y);
      if (nd > 0.78 + n * 0.3) continue;
      const clump = hash(seed, Math.floor((x + 40) / 3), Math.floor((y + 40) / 3)) - 0.5;
      const l = -x / rx * 0.45 + -y / ry * 0.75 - nd * 0.35 + clump * 0.55 + (n - 0.5) * 0.25;
      const c = l > 0.62 ? r[4] : l > 0.22 ? r[3] : l > -0.2 ? r[2] : l > -0.6 ? r[1] : r[0];
      b.px(cx + x + ox, cy + y, c);
    }
  }
}
function trunk(b, x, y, h, w, bark, lean = 0) {
  for (let j = 0; j < h; j++) {
    const off = Math.round(lean * j / h);
    const ww = w + (j < 2 ? 2 : 0);
    const x0 = x - Math.floor(ww / 2) + off;
    for (let i = 0; i < ww; i++) b.px(x0 + i, y - j, i === 0 ? bark[1] : i === ww - 1 ? bark[3] : bark[2]);
  }
}
function blossoms(c, cx, cy, rx, ry, n, r, seed, sw = 0) {
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k, 1) * Math.PI * 2;
    const d = Math.sqrt(hash(seed, k, 2)) * 0.85;
    const x = Math.round(cx + Math.cos(a) * rx * d + sw * 0.5);
    const y = Math.round(cy + Math.sin(a) * ry * d);
    c.b.px(x, y, r[4]);
    c.b.px(x + 1, y, r[3]);
    c.b.px(x, y + 1, r[3]);
    c.b.px(x + 1, y + 1, r[1]);
  }
}
var TREE_DIMS = [null, null, null, { th: 7, tw: 2, rx: 6, ry: 5 }, { th: 11, tw: 3, rx: 9, ry: 7 }, { th: 13, tw: 3, rx: 10, ry: 8 }, { th: 15, tw: 4, rx: 12, ry: 9 }];
function tree(c, x, y, s, species, seed, big = false) {
  const { b, pal } = c;
  const f = pal.foliage, bl = pal.blossom;
  const sw = sway(c, seed, s >= 4 ? 1.4 : 0.8);
  if (s <= 1) {
    b.ellipse(x, y, big ? 6 : 3, big ? 3 : 1, 4861468);
    if (big) for (let i = -4; i <= 4; i += 2) b.hline(x + i - 1, x + i, y - 1 + (i & 2 ? 1 : 0), 8015402);
    const lean = sw > 0.4 ? 1 : 0;
    b.line(x, y - 1, x + lean, y - 4, f[1]);
    b.px(x - 1 + lean, y - 4, f[3]);
    b.px(x - 2 + lean, y - 5, f[4]);
    b.px(x - 1 + lean, y - 5, f[3]);
    b.px(x + 1 + lean, y - 5, f[2]);
    b.px(x + 2 + lean, y - 6, f[3]);
    return;
  }
  if (s === 2) {
    shadow(b, x, y, 4);
    b.line(x, y, x, y - 7, WOOD[2]);
    b.px(x + 1, y - 3, WOOD[3]);
    foliage(b, x + sw * 0.5, y - 9, 4, 4, species === "cherry" ? pal.blossom : f, seed);
    return;
  }
  const d = TREE_DIMS[s];
  const th = d.th + (big ? 3 : 0), rx = d.rx + (big ? 3 : 0), ry = d.ry + (big ? 2 : 0);
  shadow(b, x, y, Math.round(rx * 0.8));
  const bark = species === "crystal" ? ramp(9082552) : species === "mystic" ? ramp(4864602) : WOOD;
  const top = y - th;
  if (species === "pine") {
    trunk(b, x, y, Math.round(th * 0.6), Math.max(2, d.tw - 1), bark);
    const layers = s;
    for (let i = 0; i < layers; i++) {
      const base = Math.round(y - th * 0.45 - i * (ry * 0.75));
      const hw = Math.round(rx * (1 - i / (layers + 1.2)));
      const hh = Math.round(ry * 0.95);
      const ox = Math.round(sw * (i + 1) / layers);
      for (let r = 0; r < hh; r++) {
        const w = Math.round(hw * (r + 1) / hh);
        for (let k = -w; k <= w; k++) {
          const n = hash(seed, i, r, k);
          const l = -k / (w + 1) * 0.7 + (n - 0.5) * 0.6 - r / hh * 0.2;
          b.px(x + k + ox, base - hh + r, r === hh - 1 && n > 0.5 ? f[0] : l > 0.35 ? f[4] : l > 0 ? f[3] : l > -0.4 ? f[2] : f[1]);
        }
      }
      if (s >= 6 && hash(seed, i) > 0.3) c.lights.push({ x: x + ox, y: base - hh, r: 5, c: pal.glow, k: 0.4 });
    }
    if (s >= 5) blossoms(c, x, top - ry * 0.4, rx * 0.7, ry * 1.2, s * 3, bl, seed);
    if (s >= 6) c.lights.push({ x, y: top - ry, r: rx + 6, c: pal.glow, k: 0.35 });
    return;
  }
  trunk(b, x, y, th + 2, d.tw, bark, sw * 0.4);
  const cy = top - Math.round(ry * 0.45);
  const canopy = species === "cherry" && s >= 4 ? bl : f;
  if (s >= 4) {
    b.line(x, top + 3, x - Math.round(rx * 0.55), top - 1, bark[1]);
    b.line(x, top + 2, x + Math.round(rx * 0.55), top - 2, bark[2]);
    foliage(b, x - rx * 0.6 + sw * 0.6, cy + 2, Math.round(rx * 0.55), Math.round(ry * 0.7), canopy.map((k) => shade(k, 0.85)), seed + 1, sw);
    foliage(b, x + rx * 0.6 + sw * 0.6, cy + 3, Math.round(rx * 0.55), Math.round(ry * 0.7), canopy, seed + 2, sw);
  }
  if (species === "crystal") {
    foliage(b, x + sw * 0.3, cy, Math.round(rx * 0.7), Math.round(ry * 0.7), ramp(mix(f[2], 2779738, 0.5)), seed, sw);
    const shards = s * 3;
    for (let k = 0; k < shards; k++) {
      const a = hash(seed, k, 3) * Math.PI * 2;
      const dd = Math.sqrt(hash(seed, k, 4)) * 0.8;
      const sx = Math.round(x + Math.cos(a) * rx * dd + sw * 0.5);
      const sy = Math.round(cy + Math.sin(a) * ry * dd);
      const h = 3 + Math.round(hash(seed, k, 5) * (s + 1));
      const r = k % 4 === 0 && s >= 5 ? bl : f;
      for (let j = 0; j < h; j++) {
        const w = j < 2 ? j : j > h - 2 ? h - j : 2;
        for (let i = -w; i <= w; i++) b.px(sx + i, sy - j, i < 0 ? r[3] : i === 0 ? r[4] : r[1]);
      }
      if (s >= 4 && k % 3 === 0) c.lights.push({ x: sx, y: sy - h / 2, r: 4, c: r[3], k: 0.5 });
    }
  } else {
    foliage(b, x + sw * 0.4, cy, rx, ry, canopy, seed, sw);
    if (species === "cherry" && s === 3) blossoms(c, x, cy, rx, ry, 8, bl, seed, sw);
    if (s >= 5 && species !== "maple") blossoms(c, x, cy, rx, ry, s * 5, bl, seed + 9, sw);
    if (species === "maple" && s >= 5) blossoms(c, x, cy, rx, ry, s * 4, ramp(16761404), seed + 9, sw);
    if (species === "willow")
      for (let k = -rx + 1; k < rx; k += 2) {
        const len = 2 + Math.round(hash(seed, k) * ry * 0.9);
        const base = cy + Math.round(ry * 0.5 * Math.sqrt(Math.max(0, 1 - k * k / (rx * rx))));
        b.line(x + k + sw, base, x + k + sw * 1.6, base + len, k % 4 === 0 ? f[3] : f[1]);
      }
    if (species === "mystic" && s >= 4)
      for (let k = 0; k < s; k++) {
        const ox = Math.cos(c.t * 0.8 + k * 1.7) * (rx + 2);
        const oy = Math.sin(c.t * 1.1 + k * 2.3) * ry * 0.6;
        b.px(x + ox, cy + oy, 16777215);
        c.lights.push({ x: x + ox, y: cy + oy, r: 4, c: pal.glow, k: 0.6 });
      }
  }
  if (s >= 6) {
    c.lights.push({ x, y: cy, r: rx + 8, c: pal.glow, k: 0.3 });
    for (let k = 0; k < 6; k++)
      if (blink(c, seed + k, 2.5)) b.px(x + (hash(seed, k, 7) - 0.5) * rx * 2.4, cy + (hash(seed, k, 8) - 0.5) * ry * 2.4, 16777215);
  }
}
function flower(c, x, y, s, seed) {
  const { b, pal } = c;
  const col = pal.flowers[Math.floor(hash(seed, 1) * pal.flowers.length)];
  const r = ramp(col);
  const stem = pal.grass[1];
  const one = (fx, fy, h, big, sd) => {
    const bob = c.motion && Math.sin(c.t * 2.2 + sd * 30) > 0.5 ? -1 : 0;
    const sw = Math.round(sway(c, sd, 0.6, 1.8));
    b.line(fx, fy, fx + sw, fy - h, stem);
    if (h > 3) b.px(fx + 1, fy - 2, pal.grass[3]);
    const hx = fx + sw, hy = fy - h + bob;
    if (big) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) b.px(hx + dx, hy + dy, Math.abs(dx) + Math.abs(dy) === 2 ? r[2] : r[3]);
      b.px(hx - 2, hy, r[1]);
      b.px(hx + 2, hy, r[2]);
      b.px(hx, hy - 2, r[4]);
    } else for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.px(hx + dx, hy + dy, dy < 0 ? r[4] : r[3]);
    b.px(hx, hy, 16765503);
  };
  if (s === 1) {
    b.line(x, y, x, y - 2, stem);
    b.px(x, y - 3, r[1]);
    return;
  }
  if (s === 2) return one(x, y, 3, false, seed);
  if (s === 3) {
    b.px(x - 1, y - 1, pal.grass[3]);
    return one(x, y, 4, true, seed);
  }
  one(x - 2, y, 3, s >= 5, seed + 1);
  one(x + 2, y + 1, 4, s >= 5, seed + 2);
  one(x, y - 1, 5, true, seed + 3);
  if (s >= 6) {
    c.lights.push({ x, y: y - 6, r: 6, c: col, k: 0.55 });
    if (blink(c, seed)) b.px(x + 2, y - 9, 16777215);
  }
}
function bush(c, x, y, s, seed) {
  const { b, pal } = c;
  const f = pal.foliage;
  const sw = sway(c, seed, 0.6);
  if (s === 1) {
    b.px(x, y, f[1]);
    b.px(x - 1, y - 1, f[3]);
    b.px(x + 1, y - 1, f[2]);
    b.px(x, y - 2, f[4]);
    return;
  }
  const rx = [0, 0, 3, 4, 5, 5, 6][s], ry = [0, 0, 2, 3, 4, 4, 4][s];
  shadow(b, x, y, rx);
  if (s >= 4) foliage(b, x - rx * 0.6, y - ry, Math.round(rx * 0.7), ry, f.map((k) => shade(k, 0.85)), seed + 3, sw);
  foliage(b, x, y - ry, rx, ry, f, seed, sw);
  if (s >= 5) blossoms(c, x, y - ry, rx * 0.8, ry * 0.8, 5, s >= 6 ? pal.blossom : ramp(14168122), seed);
  if (s >= 6) c.lights.push({ x, y: y - ry, r: rx + 3, c: pal.glow, k: 0.3 });
}
function rock(c, x, y, s, seed) {
  const { b, pal } = c;
  const st = (cx, cy, rx, ry, sd) => {
    for (let j = -ry; j <= ry; j++)
      for (let i = -rx; i <= rx; i++) {
        const nd = i * i / (rx * rx) + j * j / (ry * ry);
        if (nd > 1 || j > 0 && nd > 0.85) continue;
        const l = -i / rx * 0.5 - j / ry * 0.8 + (hash(sd, i, j) - 0.5) * 0.3;
        b.px(cx + i, cy + j, l > 0.5 ? STONE[4] : l > 0.1 ? STONE[3] : l > -0.3 ? STONE[2] : STONE[1]);
      }
  };
  if (s === 1) {
    b.px(x, y, STONE[3]);
    b.px(x + 1, y, STONE[1]);
    return;
  }
  shadow(b, x, y + 1, s >= 4 ? 5 : 3);
  if (s === 5 || s === 6) {
    for (let j = 0; j < 11; j++) for (let i = -2; i <= 2; i++) b.px(x + i, y - j, i < 0 ? STONE[3] : i === 0 ? STONE[2] : STONE[1]);
    b.hline(x - 1, x + 1, y - 11, STONE[4]);
    b.px(x - 2, y - 4, pal.grass[2]);
    b.px(x - 1, y - 3, pal.grass[3]);
    b.px(x + 2, y - 1, pal.grass[1]);
    if (s === 6) {
      const g = pal.glow;
      for (const [i, j] of [[0, 3], [-1, 5], [1, 6], [0, 8]]) b.px(x + i, y - j, g);
      c.lights.push({ x, y: y - 6, r: 7, c: g, k: 0.5 + (c.motion ? Math.sin(c.t * 2) * 0.15 : 0) });
    }
    return;
  }
  if (s === 4) {
    st(x - 3, y - 1, 3, 2, seed);
    st(x + 2, y - 2, 3, 3, seed + 1);
  } else st(x, y - 2, s === 2 ? 3 : 4, s === 2 ? 2 : 3, seed);
  if (s >= 3) for (let i = -2; i <= 1; i++) b.px(x + i, y - (s === 4 ? 4 : 4) - (i === -1 ? 1 : 0), pal.grass[2 + (i & 1)]);
}
function lantern(c, x, y, s, seed) {
  const { b } = c;
  const flick = c.motion ? 0.85 + Math.sin(c.t * 9 + seed * 50) * 0.08 + Math.sin(c.t * 23 + seed) * 0.05 : 0.9;
  const light = (lx, ly, r = 8) => c.lights.push({ x: lx, y: ly, r, c: LAMP, k: flick });
  shadow(b, x, y, 2);
  if (s === 1) {
    b.rect(x - 1, y - 2, 3, 2, STONE[2]);
    b.px(x - 1, y - 2, STONE[3]);
    b.px(x, y - 3, LAMP);
    b.px(x, y - 4, 16774848);
    return light(x, y - 3, 5);
  }
  if (s === 2 || s === 3) {
    b.rect(x, y - 10, 1, 11, WOOD[1]);
    b.rect(x + 1, y - 10, 1, 11, WOOD[3]);
    if (s === 2) {
      b.rect(x - 1, y - 14, 4, 4, WOOD[1]);
      b.rect(x, y - 13, 2, 2, LAMP);
      return light(x + 0.5, y - 12);
    }
    b.hline(x + 1, x + 5, y - 10, WOOD[2]);
    b.px(x + 5, y - 9, WOOD[0]);
    b.rect(x + 4, y - 8, 3, 4, RED[2]);
    b.px(x + 5, y - 7, LAMP);
    b.px(x + 5, y - 6, LAMP);
    b.hline(x + 4, x + 6, y - 8, RED[3]);
    return light(x + 5, y - 6);
  }
  const toro = (tx, scale) => {
    b.rect(tx - 2, y - 1, 5, 2, STONE[1]);
    b.hline(tx - 2, tx + 2, y - 1, STONE[3]);
    b.rect(tx - 1, y - 7, 3, 6, STONE[2]);
    b.px(tx - 1, y - 6, STONE[3]);
    b.rect(tx - 2, y - 11, 5, 4, STONE[1]);
    b.rect(tx - 1, y - 10, 3, 2, LAMP);
    b.hline(tx - 3, tx + 3, y - 12, STONE[3]);
    b.hline(tx - 2, tx + 2, y - 13, STONE[4]);
    b.px(tx, y - 14, STONE[3]);
    light(tx, y - 9, 9 * scale);
  };
  if (s === 5) {
    toro(x - 3, 1);
    toro(x + 3, 1);
  } else toro(x, s === 6 ? 1.3 : 1);
  if (s === 6)
    for (let k = 0; k < 3; k++) {
      const a = c.t * 1.2 + k * 2.1;
      const ox = Math.cos(a) * 6, oy = Math.sin(a * 1.3) * 3 - 16;
      b.px(x + ox, y + oy, 16774848);
      c.lights.push({ x: x + ox, y: y + oy, r: 4, c: c.pal.glow, k: 0.6 });
    }
}
var STAR_TIERS = [GOLD.map((k) => mix(k, 10508330, 0.5)), STONE, GOLD, ramp(8382719), ramp(16743136), ramp(16774336)];
function collectible(c, x, y, s, seed) {
  const { b } = c;
  shadow(b, x, y, 3);
  b.rect(x - 2, y - 3, 5, 3, STONE[2]);
  b.hline(x - 2, x + 2, y - 3, STONE[4]);
  b.px(x + 2, y - 2, STONE[1]);
  const r = STAR_TIERS[s - 1];
  const bob = c.motion ? Math.round(Math.sin(c.t * 2 + seed * 10) * 1.2) : 0;
  const sy = y - 9 + bob;
  const star = [[0, -3], [0, -2], [-1, -1], [0, -1], [1, -1], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0], [-1, 1], [0, 1], [1, 1], [-2, 2], [-1, 2], [1, 2], [2, 2]];
  for (const [i, j] of star) b.px(x + i, sy + j, i < 0 || j < 0 ? r[3] : r[2]);
  b.px(x - 1, sy - 1, r[4]);
  b.px(x, sy - 2, r[4]);
  if (s >= 3) c.lights.push({ x, y: sy, r: 4 + s, c: r[3], k: 0.35 + s * 0.06 });
  if (s >= 5 && blink(c, seed)) b.px(x + 4, sy - 3, 16777215);
}
function bridge(c, x, y, s) {
  const { b } = c;
  const wood = s === 6 ? RED : WOOD;
  const L = 10 + s;
  const arch = [0, 1, 2, 3, 4, 4, 5][s];
  for (let i = -L; i <= L; i++) {
    const h = Math.round(arch * (1 - (i / L) ** 2));
    const px = x + i, py = y + Math.round(i / 2) - h - 1;
    for (let j = -2; j <= 2; j++) b.px(px - j, py + Math.round(j / 2), i % 2 === 0 ? wood[2] : wood[3]);
    b.px(px + 2, py + 2, wood[0]);
    if (s >= 3) {
      if (i % 4 === 0) {
        b.line(px - 3, py - 1, px - 3, py - 4, wood[1]);
        b.line(px + 3, py + 1, px + 3, py - 2, wood[1]);
      }
      b.px(px - 3, py - 4, wood[3]);
      b.px(px + 3, py - 2, wood[3]);
    }
  }
  if (s >= 5) for (const e of [-L, L]) {
    const py = y + Math.round(e / 2) - 1;
    b.rect(x + e - 4, py - 8, 2, 6, STONE[2]);
    b.px(x + e - 4, py - 9, LAMP);
    c.lights.push({ x: x + e - 4, y: py - 9, r: 7, c: LAMP, k: 0.8 });
  }
}
function bench(c, x, y, s) {
  const { b } = c;
  const w = s === 6 ? GOLD : WOOD;
  shadow(b, x, y, 5);
  if (s === 1) {
    b.ellipse(x, y - 2, 4, 2, WOOD[2]);
    b.hline(x - 3, x + 3, y - 3, WOOD[3]);
    b.ellipse(x + 4, y - 2, 1, 2, 13148272);
    return;
  }
  for (let i = -5; i <= 5; i++) {
    const py = y - 3 + Math.round(i / 2.5);
    b.px(x + i, py, w[3]);
    b.px(x + i, py + 1, w[2]);
    if (s >= 3) {
      b.px(x + i, py - 3, w[3]);
      b.px(x + i, py - 4, w[2]);
    }
  }
  for (const i of [-4, 4]) b.line(x + i, y - 2 + Math.round(i / 2.5), x + i, y + Math.round(i / 2.5), w[0]);
  if (s >= 4) {
    b.rect(x + 6, y - 2, 3, 3, 9067060);
    b.px(x + 7, y - 3, 16738954);
    b.px(x + 6, y - 4, 16765503);
    b.px(x + 8, y - 3, c.pal.foliage[3]);
  }
  if (s >= 5) {
    b.rect(x - 7, y - 8, 1, 8, WOOD[1]);
    b.px(x - 7, y - 9, LAMP);
    c.lights.push({ x: x - 7, y: y - 9, r: 6, c: LAMP, k: 0.7 });
  }
}
function board(c, x, y, s, seed) {
  const { b } = c;
  shadow(b, x, y, 5);
  b.rect(x - 5, y - 12, 1, 12, WOOD[1]);
  b.rect(x + 5, y - 12, 1, 12, WOOD[1]);
  if (s === 1) {
    b.rect(x - 4, y - 12, 9, 3, WOOD[3]);
    b.hline(x - 4, x + 4, y - 12, WOOD[4]);
    return;
  }
  b.rect(x - 6, y - 14, 13, 8, WOOD[2]);
  b.rect(x - 5, y - 13, 11, 6, 13148272);
  const notes = [16777215, 16773258, 10475775, 16756936];
  for (let k = 0; k < Math.min(6, s + 1); k++) b.rect(x - 4 + k % 3 * 3, y - 12 + Math.floor(k / 3) * 3, 2, 2, notes[(k + seed) % 4]);
  if (s >= 4) for (const [fx, col] of [[x - 5, 14702652], [x + 5, 4830975]]) {
    b.line(fx, y - 14, fx, y - 20, WOOD[1]);
    const wv = c.motion && Math.sin(c.t * 4 + fx) > 0 ? 1 : 0;
    b.rect(fx + 1, y - 20 + wv, 3, 2, col);
  }
  if (s >= 6) {
    b.hline(x - 8, x + 8, y - 15, RED[2]);
    b.hline(x - 7, x + 7, y - 16, RED[3]);
    b.hline(x - 5, x + 5, y - 17, RED[3]);
  }
}
function fountain(c, x, y, s, seed) {
  const { b, theme } = c;
  const water = ramp(theme.water);
  const rx = [0, 3, 5, 6, 7, 8, 8][s];
  shadow(b, x, y + 1, rx + 1);
  if (s === 1) {
    b.ellipse(x, y, rx, 1, water[2]);
    if (blink(c, seed, 5)) b.px(x, y - 1, water[4]);
    return;
  }
  b.ellipse(x, y - 1, rx, Math.ceil(rx / 2), STONE[2]);
  b.ellipse(x, y - 2, rx - 1, Math.ceil(rx / 2) - 1, water[2]);
  b.hline(x - rx + 1, x + rx - 1, y - 2 - Math.ceil(rx / 2) + 1, STONE[4]);
  for (let i = -rx + 2; i < rx - 1; i += 3) if (blink(c, seed + i, 4)) b.px(x + i, y - 2, water[4]);
  if (s >= 3) {
    const ph = s >= 4 ? 9 : 6;
    b.rect(x - 1, y - ph, 2, ph - 2, STONE[3]);
    if (s >= 4) {
      b.ellipse(x, y - ph, 3, 1, STONE[2]);
      b.hline(x - 2, x + 2, y - ph - 1, water[3]);
    }
    for (let k = 0; k < 8; k++) {
      const p = c.motion ? (c.t * 1.4 + k / 8) % 1 : k / 8;
      const side = k % 2 ? 1 : -1;
      const dx = side * p * (s >= 4 ? 4 : 3);
      const dy = -ph - 3 - Math.sin(p * Math.PI) * 4 + p * (ph - 1);
      b.px(x + dx, y + dy, p < 0.3 ? water[4] : water[3]);
    }
  }
  if (s >= 6) {
    c.lights.push({ x, y: y - 8, r: 12, c: c.pal.glow, k: 0.45 });
    for (let k = 0; k < 4; k++) if (blink(c, seed + k)) b.px(x - 6 + k * 4, y - 13 - k % 2 * 3, 16777215);
  }
}
function gazebo(c, x, y, s) {
  const { b, pal } = c;
  const roof = s >= 6 ? RED : s >= 5 ? ramp(5925544) : ramp(8014394);
  shadow(b, x, y, 10);
  b.ellipse(x, y, 9, 4, STONE[2]);
  b.ellipse(x, y - 1, 8, 3, STONE[3]);
  for (const px of [-7, -3, 3, 7]) b.rect(x + px, y - 14 + (Math.abs(px) === 3 ? 1 : 0), 1, 14 - (Math.abs(px) === 3 ? 2 : 0), px < 0 ? WOOD[1] : WOOD[3]);
  if (s === 1) {
    b.hline(x - 7, x + 7, y - 14, WOOD[2]);
    return;
  }
  if (s === 2) {
    for (let i = -9; i <= 9; i += 2) b.line(x + i, y - 15, x + i + 1, y - 16, WOOD[2]);
    b.hline(x - 9, x + 9, y - 14, WOOD[3]);
    for (let k = 0; k < 10; k++) b.px(x - 8 + k * 2, y - 16 - (k % 3 === 0 ? 1 : 0), pal.foliage[2 + (k % 3 === 0 ? 1 : 0)]);
    return;
  }
  const tier = (base, hw, h) => {
    for (let j = 0; j < h; j++) {
      const w = Math.round(hw * (1 - j / h)) + 1;
      for (let i = -w; i <= w; i++) b.px(x + i, base - j, j === 0 ? roof[0] : i < -w / 3 ? roof[3] : i > w / 3 ? roof[1] : roof[2]);
    }
    b.px(x - hw - 1, base + 1, roof[1]);
    b.px(x + hw + 1, base + 1, roof[1]);
  };
  tier(y - 14, 11, 7);
  if (s >= 6) tier(y - 21, 7, 6);
  b.px(x, s >= 6 ? y - 28 : y - 22, GOLD[3]);
  if (s >= 4) for (const lx of [-7, 7]) {
    b.rect(x + lx, y - 12, 1, 2, RED[2]);
    b.px(x + lx, y - 11, LAMP);
    c.lights.push({ x: x + lx, y: y - 11, r: 7, c: LAMP, k: 0.8 });
  }
  if (s === 5) blossoms(c, x, y - 17, 10, 3, 10, pal.blossom, 7);
  if (s >= 6) c.lights.push({ x, y: y - 10, r: 14, c: LAMP, k: 0.25 });
}
function shrine(c, x, y, s, seed) {
  const { b, pal } = c;
  shadow(b, x, y, 5);
  if (s === 1) {
    b.rect(x - 1, y - 6, 3, 6, STONE[2]);
    b.px(x - 1, y - 6, STONE[4]);
    b.px(x + 1, y - 1, STONE[1]);
    return;
  }
  if (s <= 3) {
    const w = s === 2 ? 3 : 4;
    b.rect(x - w, y - 6, w * 2 + 1, 6, WOOD[2]);
    b.rect(x - 1, y - 4, 3, 4, WOOD[0]);
    for (let j = 0; j < 3; j++) b.hline(x - w - 2 + j, x + w + 2 - j, y - 7 - j, j === 0 ? RED[1] : RED[2]);
    if (s === 3) {
      b.px(x, y - 3, LAMP);
      c.lights.push({ x, y: y - 3, r: 5, c: LAMP, k: 0.6 });
    }
    return;
  }
  const col = s >= 5 ? ramp(mix(RED[2], pal.glow, 0.25)) : RED;
  b.rect(x - 6, y - 14, 2, 14, col[2]);
  b.rect(x + 5, y - 14, 2, 14, col[1]);
  b.hline(x - 9, x + 9, y - 15, col[3]);
  b.hline(x - 9, x + 9, y - 16, col[2]);
  b.px(x - 10, y - 17, col[2]);
  b.px(x + 10, y - 17, col[2]);
  b.hline(x - 7, x + 7, y - 11, col[2]);
  b.rect(x - 1, y - 14, 2, 3, WOOD[0]);
  if (s >= 5) c.lights.push({ x, y: y - 10, r: 13, c: pal.glow, k: 0.35 });
  if (s >= 6)
    for (let k = 0; k < 4; k++) {
      const a = c.t * 0.9 + k * 1.57;
      const ox = Math.cos(a) * 9, oy = -8 + Math.sin(a) * 3;
      b.px(x + ox, y + oy, 16777215);
      c.lights.push({ x: x + ox, y: y + oy, r: 4, c: pal.glow, k: 0.7 });
    }
  if (blink(c, seed)) b.px(x, y - 18, 16777215);
}

// src/lib/render/scene.ts
var statics = /* @__PURE__ */ new WeakMap();
function buildSky(theme, seed) {
  const b = new PixelBuffer(W, H);
  for (let y = 0; y < H; y++) b.hline(0, W - 1, y, mix(theme.skyTop, theme.skyBottom, Math.min(1, y / 170)));
  const far = mix(theme.skyBottom, 4881050, 0.35), near = mix(theme.skyBottom, 3107418, 0.55);
  for (let x = 0; x < W; x++) {
    const h1 = 34 + Math.sin(x * 0.021 + seed) * 12 + Math.sin(x * 0.067 + seed * 2) * 5;
    for (let y = Math.round(150 - h1); y < H; y++) b.px(x, y, mix(far, theme.skyBottom, Math.max(0, (y - 150) / 120)));
    const h2 = 14 + Math.sin(x * 0.04 + seed * 3) * 6 + (hash(seed, Math.floor(x / 3)) > 0.5 ? 3 : 0);
    for (let y = Math.round(185 - h2); y < H; y++) b.px(x, y, mix(near, theme.skyBottom, Math.max(0, (y - 185) / 90)));
  }
  for (let y = 200; y < H; y++) b.hline(0, W - 1, y, theme.skyBottom, (y - 200) / 70);
  return b;
}
var OY_TOP = 60;
var DIRT = [9067060, 7620650, 6175266, 4861468];
function diamondRows(sx, sy, fn) {
  for (let r = 0; r < 8; r++) {
    const hw = r < 4 ? 2 * r + 2 : 2 * (7 - r) + 2;
    fn(sx - hw, sx + hw - 1, sy + r, sx);
  }
}
function buildTerrain(layout, theme) {
  const b = new PixelBuffer(W, H);
  const at = (x, y) => x < 0 || y < 0 || x >= GRID || y >= GRID ? null : layout.tiles[y * GRID + x];
  const sorted = [...layout.land].sort((a, b2) => a.gx + a.gy - (b2.gx + b2.gy));
  for (const t of sorted) {
    const { x: sx, y: sy } = iso(t.gx, t.gy);
    const g = palette(biomeById(t.biome), theme).grass;
    if (!at(t.gx + 1, t.gy) || !at(t.gx, t.gy + 1)) {
      for (let d = DEPTH; d >= 1; d--)
        diamondRows(sx, sy + d, (x0, x1, y, cx) => {
          for (let x = x0; x <= x1; x++) {
            const left = x < cx;
            const n = hash(x, y, 3);
            let c = d <= 1 ? g[1] : d === 2 ? g[0] : DIRT[Math.min(3, Math.floor((d + n * 2) / 3.5))];
            if (d > 3 && n > 0.93) c = STONE[2];
            b.px(x, y, left ? mix(c, 1708064, 0.28) : c);
          }
        });
    }
    const parity = t.gx + t.gy & 1 ? 0.04 : 0;
    diamondRows(sx, sy, (x0, x1, y) => {
      for (let x = x0; x <= x1; x++) {
        const n = hash(x >> 1, y >> 1, 11);
        let c;
        if (t.kind === "water") c = y === sy || y === sy + 1 ? 4864548 : 3812894;
        else if (t.kind === "path") {
          const m = hash(Math.floor((x + (y & 2)) / 3), y >> 1, 5);
          c = m > 0.72 ? 14732708 : m < 0.2 ? 10126434 : 13349770;
        } else {
          const patch = hash(x >> 3, y >> 2, 12) * 0.6 + hash(x >> 2, y >> 1, 13) * 0.4;
          c = patch > 0.66 ? mix(g[2], g[3], 0.55) : patch < 0.28 ? mix(g[2], g[1], 0.45) : g[2];
          if (n > 0.93) c = g[3];
          else if (n < 0.04) c = g[1];
        }
        c = mix(c, 662032, Math.max(0, Math.min(0.14, (y - OY_TOP) / 1400 - (x - OX) / 2600)));
        b.px(x, y, mix(c, 0, parity));
      }
    });
    if (t.kind === "grass" && hash(layout.seed, t.gx, t.gy, 21) < 0.18) {
      const dx = sx + Math.round((hash(t.gx, t.gy, 1) - 0.5) * 8), dy = sy + 3 + Math.round(hash(t.gx, t.gy, 2) * 2);
      const pal = palette(biomeById(t.biome), theme);
      switch (t.biome) {
        case "crystal":
          b.px(dx, dy, pal.foliage[4]);
          b.px(dx, dy - 1, pal.foliage[3]);
          b.px(dx + 1, dy, pal.foliage[1]);
          break;
        case "mystic":
          b.px(dx, dy, 15261904);
          b.px(dx - 1, dy - 1, 11553496);
          b.px(dx, dy - 1, 13660415);
          b.px(dx + 1, dy - 1, 11553496);
          break;
        case "autumn":
          b.px(dx, dy, 14705962);
          b.px(dx + 2, dy + 1, 16757820);
          break;
        case "forest":
          b.px(dx, dy, g[0]);
          b.px(dx - 1, dy - 1, g[1]);
          b.px(dx + 1, dy - 1, g[1]);
          break;
        case "zen":
          b.px(dx, dy, STONE[3]);
          b.px(dx + 1, dy, STONE[1]);
          break;
        default:
          b.px(dx, dy, pal.flowers[0]);
          b.px(dx + 3, dy + 1, pal.flowers[1 % pal.flowers.length]);
      }
    }
  }
  return b;
}
function composite(dst, src) {
  const s = src.data, d = dst.data;
  for (let i = 0; i < s.length; i += 4)
    if (s[i + 3]) {
      d[i] = s[i];
      d[i + 1] = s[i + 1];
      d[i + 2] = s[i + 2];
      d[i + 3] = 255;
    }
}
function cloud(b, x, y, s) {
  b.ellipse(x, y + 1, 9 * s, 3, 14214386, 0.9);
  b.ellipse(x - 5 * s, y, 5 * s, 3, 16777215, 0.92);
  b.ellipse(x + 2 * s, y - 2, 6 * s, 4, 16777215, 0.92);
  b.ellipse(x + 7 * s, y, 4 * s, 2, 16054527, 0.92);
}
var REVEAL_STEP = 0.32;
var REVEAL_FIRST = ["grass", "pond", "heartTree", "repoTree"];
var revealRank = (k) => REVEAL_FIRST.indexOf(k) + 1 || 9;
function renderScene(b, layout, p, o) {
  const key = `${o.theme.id}`;
  let st = statics.get(layout);
  if (!st || st.key !== key) {
    st = { key, sky: buildSky(o.theme, layout.seed % 7), terrain: buildTerrain(layout, o.theme) };
    statics.set(layout, st);
  }
  let lx0 = W, lx1 = 0, ly0 = H;
  for (const t2 of layout.land) {
    const q = iso(t2.gx, t2.gy);
    lx0 = Math.min(lx0, q.x);
    lx1 = Math.max(lx1, q.x);
    ly0 = Math.min(ly0, q.y);
  }
  const moonX = lx0 + 14, sunX = lx1 - 14, skyY = Math.max(14, ly0 - 44);
  const night = Math.max(o.night, o.theme.id === "cyber" ? 0.55 : o.theme.id === "fantasy" ? 0.3 : 0);
  const t = o.t;
  b.copyFrom(st.sky);
  b.id = 0;
  if (night < 1) {
    b.ellipse(sunX, skyY, 8, 8, 16774336, 1 - night);
    b.glow(sunX, skyY, 22, 16771488, 0.6 * (1 - night));
  }
  for (let i = 0; i < 4; i++) {
    const x = (hash(layout.seed, i) * (W + 80) + (o.motion ? t * (2.5 + i * 0.8) : 0)) % (W + 80) - 40;
    cloud(b, x, 16 + i * 11, i === 1 ? 1.3 : 1);
  }
  composite(b, st.terrain);
  const ctx = { b, t, motion: o.motion, theme: o.theme, night, lights: [], pal: palette(biomeById(p.mainBiome), o.theme) };
  const palOf = (id) => palette(biomeById(id), o.theme);
  const water = ramp(o.theme.water);
  const order = /* @__PURE__ */ new Map();
  [...layout.placements].sort((a, c) => revealRank(a.obj.kind) - revealRank(c.obj.kind)).forEach((pl, i) => order.set(pl, Math.min(3.2, i * 0.06)));
  const shown = (pl) => {
    if (o.reveal === void 0) return pl.obj.stage;
    const e = o.reveal - order.get(pl);
    return e < 0 ? 0 : Math.min(pl.obj.stage, Math.floor(e / REVEAL_STEP) + 1);
  };
  for (const pl of layout.placements) {
    const s = shown(pl);
    if (!s) continue;
    b.id = pl.index;
    ctx.pal = palOf(pl.obj.biome);
    let { x, y } = pl;
    const fx = o.effects?.find((e) => e.index === pl.index && t - e.start < 0.6);
    if (fx) y -= Math.round(Math.sin((t - fx.start) / 0.6 * Math.PI) * 3);
    if (o.selected === pl.index && pl.obj.kind !== "grass" && pl.obj.kind !== "pond") {
      const id = b.id;
      b.id = 0;
      const pulse = o.motion ? (Math.sin(t * 5) + 1) / 2 : 1;
      for (let a = 0; a < 40; a++) b.px(pl.x + Math.cos(a / 40 * Math.PI * 2) * 9, pl.y + Math.sin(a / 40 * Math.PI * 2) * 4.5, 16774048, 0.5 + pulse * 0.5);
      b.id = id;
    }
    switch (pl.obj.kind) {
      case "grass": {
        b.id = 0;
        const per = [0, 1, 2, 3, 4, 5, 7][s];
        for (const tile of layout.land) {
          if (tile.kind !== "grass") continue;
          const g = palOf(tile.biome).grass;
          const { x: tx, y: ty } = iso(tile.gx, tile.gy);
          for (let k = 0; k < per; k++) {
            const h0 = hash(layout.seed, tile.gx, tile.gy, k);
            const bx = tx + Math.round((h0 - 0.5) * 10), by = ty + 2 + Math.round(hash(tile.gx, tile.gy, k, 4) * 4);
            const hgt = 2 + Math.round(h0 * (1 + s / 2));
            const sw = o.motion ? Math.round(Math.sin(t * 1.6 + tile.gx * 0.6 + tile.gy * 0.4 + k) * 0.8) : 0;
            b.px(bx, by, g[1]);
            for (let j = 1; j < hgt; j++) b.px(bx + (j === hgt - 1 ? sw : 0), by - j, j === hgt - 1 ? g[4] : g[3]);
            b.px(bx + 1, by - 1, g[2]);
            if (s >= 5 && h0 > 0.85) b.px(bx + sw, by - hgt, palOf(tile.biome).flowers[k % 3]);
          }
        }
        break;
      }
      case "pond":
        drawPond(ctx, layout.pond, s, water, layout.seed);
        break;
      case "heartTree":
        tree(ctx, x, y, s, ctx.pal.species, pl.seed, true);
        break;
      case "repoTree":
        tree(ctx, x, y, s, ctx.pal.species, pl.seed);
        break;
      case "flower":
        flower(ctx, x, y, s, pl.seed);
        break;
      case "bush":
        bush(ctx, x, y, s, pl.seed);
        break;
      case "rock":
        rock(ctx, x, y, s, pl.seed);
        break;
      case "lantern":
        lantern(ctx, x, y, s, pl.seed);
        break;
      case "collectible":
        collectible(ctx, x, y, s, pl.seed);
        break;
      case "bridge":
        bridge(ctx, x, y, s);
        break;
      case "bench":
        bench(ctx, x, y, s);
        break;
      case "board":
        board(ctx, x, y, s, Math.floor(pl.seed * 10));
        break;
      case "fountain":
        fountain(ctx, x, y, s, pl.seed);
        break;
      case "gazebo":
        gazebo(ctx, x, y, s);
        break;
      case "shrine":
        shrine(ctx, x, y, s, pl.seed);
        break;
    }
    if (o.reveal !== void 0 && s > 0) {
      const e = o.reveal - order.get(pl);
      if (e < pl.obj.stage * REVEAL_STEP && e % REVEAL_STEP < 0.14) {
        b.id = 0;
        for (let k = 0; k < 4; k++) b.px(x + Math.cos(k * 1.57 + e * 9) * 5, y - 6 + Math.sin(k * 1.57 + e * 9) * 4, 16776144);
      }
    }
  }
  b.id = 0;
  outline(b);
  for (const e of o.effects ?? []) {
    const a = t - e.start;
    const pl = layout.placements[e.index - 1];
    if (!pl || a > 0.9) continue;
    const pal = palOf(pl.obj.biome);
    const cols = pl.obj.kind === "flower" ? pal.flowers : pl.obj.kind.endsWith("Tree") ? [pal.foliage[3], pal.blossom[3]] : [16774048, 16777215];
    for (let k = 0; k < 10; k++) {
      const ang = k / 10 * Math.PI * 2 + hash(k, e.start) * 0.5;
      const sp = 14 + hash(k, 3) * 10;
      b.px(pl.x + Math.cos(ang) * sp * a, pl.y - 10 + Math.sin(ang) * sp * a * 0.6 + a * a * 20, cols[k % cols.length], 1 - a);
    }
  }
  ambient(ctx, layout, o.ambient, o.motion ? t : 0);
  if (p.mood?.kind === "fresh")
    for (let k = 0; k < 24; k++) {
      const tile = layout.land[Math.floor(hash(layout.seed, k, 31) * layout.land.length)];
      const { x: sx, y: sy } = iso(tile.gx, tile.gy);
      const tw = Math.sin((o.motion ? t : 1) * 3 + k * 2.3);
      if (tw < 0.55) continue;
      const gx = sx + Math.round((hash(k, 32) - 0.5) * 10), gy = sy + 3 + Math.round(hash(k, 33) * 3);
      b.px(gx, gy, 16777215, tw);
      if (tw > 0.9) {
        b.px(gx - 1, gy, 15269880, 0.6);
        b.px(gx + 1, gy, 15269880, 0.6);
        b.px(gx, gy - 1, 15269880, 0.6);
      }
    }
  if (night > 0) b.tint(1 - 0.62 * night, 1 - 0.55 * night, 1 - 0.28 * night);
  if (night > 0.3) {
    for (let k = 0; k < 40; k++) {
      const sx = Math.floor(hash(k, 1) * W), sy = Math.floor(hash(k, 2) * 70);
      if (st.terrain.data[(sy * W + sx) * 4 + 3]) continue;
      b.px(sx, sy, 16777215, (night - 0.3) * (o.motion && Math.sin(t * 2 + k) > 0.7 ? 0.4 : 1));
    }
    b.ellipse(moonX, skyY, 6, 6, 15791359, night);
    b.ellipse(moonX + 3, skyY - 2, 5, 5, mix(o.theme.skyTop, 0, 0.6), night);
    b.glow(moonX, skyY, 16, 10533119, 0.5 * night);
    if (o.ambient >= 6)
      for (let x = 0; x < W; x += 1) {
        const yy = 26 + Math.sin(x * 0.03 + t * 0.4) * 8 + Math.sin(x * 0.011) * 6;
        for (let j = 0; j < 10; j++) b.px(x, yy + j, j < 5 ? 8060872 : 11565823, 0.12 * night * (1 - j / 10));
      }
  }
  const lk = 0.25 + night * 0.55;
  for (const l of ctx.lights) b.glow(l.x, l.y, l.r, l.c, l.k * lk);
}
function drawPond(c, pond, s, water, seed) {
  const { b, t } = c;
  const tt = c.motion ? t : 0;
  for (const tile of pond) {
    const { x: sx, y: sy } = iso(tile.gx, tile.gy);
    diamondRows(sx, sy + 1, (x0, x1, y) => {
      for (let x = x0; x <= x1; x++) {
        const n = hash(x >> 1, y, 4);
        const shimmer = Math.sin(x * 0.7 + y * 1.9 + tt * 2.2) + Math.sin(x * 0.23 - tt * 1.3);
        b.px(x, y, shimmer > 1.75 ? water[4] : shimmer > 1.2 ? water[3] : n < 0.3 ? water[1] : water[2]);
      }
    });
  }
  pond.forEach((tile, i) => {
    const { x: sx, y: sy } = iso(tile.gx, tile.gy);
    if (s >= 3 && hash(seed, i, 1) < 0.45) {
      const lx = sx + Math.round((hash(seed, i, 2) - 0.5) * 6), ly = sy + 4;
      b.ellipse(lx, ly, 2, 1, c.pal.grass[2]);
      b.px(lx + 1, ly, c.pal.grass[0]);
      if (hash(seed, i, 3) < 0.5) {
        b.px(lx, ly - 1, 16756944);
        b.px(lx - 1, ly - 1, 16765156);
      }
    }
    if (s >= 5 && hash(seed, i, 5) < 0.5) {
      b.px(sx - 7, sy + 4, STONE[3]);
      b.px(sx - 6, sy + 4, STONE[2]);
    }
  });
  if (s >= 4)
    for (let k = 0; k < Math.min(pond.length, s); k++) {
      const tile = pond[k * 3 % pond.length];
      const { x: sx, y: sy } = iso(tile.gx, tile.gy);
      const a = tt * (0.6 + k * 0.1) + k * 2;
      const fx = sx + Math.cos(a) * 4, fy = sy + 4 + Math.sin(a) * 1.5;
      const col = k % 2 ? 16747068 : 16777215;
      b.px(fx, fy, col);
      b.px(fx - Math.sign(Math.cos(a + 1.57)), fy, k % 2 ? 14178858 : 16752736);
    }
  if (s >= 6) {
    const back = pond.reduce((m, x) => x.gx + x.gy < m.gx + m.gy ? x : m, pond[0]);
    const { x: sx, y: sy } = iso(back.gx, back.gy);
    for (let j = 0; j < 20; j++) for (let i = -8; i <= 8; i++) {
      if (Math.abs(i) > 8 - j / 4 + hash(i, j) * 2) continue;
      const l = -i / 8 + (hash(seed, i, j) - 0.5);
      b.px(sx + i, sy + 2 - j, l > 0.4 ? STONE[3] : l > -0.3 ? STONE[2] : STONE[1]);
    }
    for (let i = -8; i <= 8; i += 2) b.px(sx + i, sy - 18 + Math.abs(i) / 2, c.pal.grass[3]);
    for (let j = 0; j < 20; j++) for (let i = -2; i <= 2; i++) {
      const flow = Math.sin((j - tt * 14) * 0.9 + i * 2);
      b.px(sx + i, sy + 3 - j, flow > 0.5 ? water[4] : flow > -0.3 ? water[3] : water[2]);
    }
    for (let k = 0; k < 6; k++) b.px(sx - 4 + k * 1.6, sy + 4 + Math.sin(tt * 6 + k) * 0.8, 16777215, 0.8);
    c.lights.push({ x: sx, y: sy - 4, r: 10, c: water[4], k: 0.3 });
  }
}
function ambient(c, layout, level, t) {
  const { b, pal, night } = c;
  const land = layout.land;
  if (!land.length) return;
  const cx = OX, cy = 66 + 76;
  const petals = c.theme.petals ?? (level >= 4 ? pal.blossom[3] : null);
  const leafCount = level >= 2 ? 6 + level * 2 : 0;
  for (let k = 0; k < leafCount; k++) {
    const p = (t * (0.05 + hash(k, 1) * 0.04) + hash(k, 2)) % 1;
    const x = (hash(k, 3) * W + p * 140 + Math.sin(t * 2 + k) * 4) % W;
    const y = p * 200 + 20;
    b.px(x, y, petals && k % 2 ? petals : pal.foliage[3], 0.9);
    if (k % 3 === 0) b.px(x + 1, y, petals ?? pal.foliage[2], 0.7);
  }
  if (level >= 3)
    for (let k = 0; k < Math.min(6, level - 1); k++) {
      const x = cx + Math.sin(t * 0.37 + k * 2.1) * (60 + k * 8) + Math.sin(t * 1.3 + k) * 6;
      const y = cy - 20 + Math.cos(t * 0.29 + k * 1.3) * 30 + Math.sin(t * 2.1 + k) * 3;
      const col = pal.flowers[k % pal.flowers.length];
      const up = Math.sin(t * 14 + k * 3) > 0;
      b.px(x, y, 2759184);
      b.px(x - 1, y + (up ? -1 : 0), col);
      b.px(x + 1, y + (up ? -1 : 0), col);
      if (up) {
        b.px(x - 2, y - 2, col);
        b.px(x + 2, y - 2, col);
      } else {
        b.px(x - 2, y, col);
        b.px(x + 2, y, col);
      }
    }
  const ff = night > 0.25 ? 8 + level * 3 : 0;
  for (let k = 0; k < ff; k++) {
    const tile = land[Math.floor(hash(layout.seed, k, 6) * land.length)];
    const { x: sx, y: sy } = iso(tile.gx, tile.gy);
    const x = sx + Math.sin(t * 0.7 + k) * 8, y = sy - 6 + Math.cos(t * 0.9 + k * 1.7) * 5;
    const on = (Math.sin(t * 2.4 + k * 1.9) + 1) / 2;
    if (on < 0.2) continue;
    b.px(x, y, 16056218, on);
    c.lights.push({ x, y, r: 5, c: 14221162, k: on * 0.9 });
  }
}
function outline(b) {
  const { w, h, ids, data } = b;
  const mark = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const id = ids[p];
      if (id) continue;
      if (ids[p - 1] || ids[p + 1] || ids[p - w] || ids[p + w]) mark[p] = 1;
    }
  for (let p = 0; p < mark.length; p++)
    if (mark[p]) {
      const i = p * 4;
      data[i] = data[i] * 0.42 + 6;
      data[i + 1] = data[i + 1] * 0.42 + 10;
      data[i + 2] = data[i + 2] * 0.42 + 14;
    }
}

// src/lib/image.ts
var clampScale = (s) => Math.max(1, Math.min(4, Math.round(s ?? 2) || 2));
function frame(rec, layout, t, opts) {
  const p = rec.progression;
  const b = new PixelBuffer(W, H);
  renderScene(b, layout, p, { t, theme: themeById(opts.theme), night: opts.night ? 1 : 0, motion: true, ambient: p.ambient });
  return crop(b, layout);
}
function gardenPNG(rec, opts) {
  return encodePNG(frame(rec, buildLayout(rec.progression, rec.username), 2.2, opts), clampScale(opts.scale));
}
function gardenGIF(rec, opts) {
  const layout = buildLayout(rec.progression, rec.username);
  const n = Math.max(6, Math.min(48, opts.frames ?? 30));
  const k = clampScale(opts.scale);
  const frames = Array.from({ length: n }, (_, i) => upscale(frame(rec, layout, 2 + i * 0.1, opts), k));
  const sample = new Uint8Array(frames[0].data.length * 3);
  [0, Math.floor(n / 3), Math.floor(2 * n / 3)].forEach((f, j) => sample.set(frames[f].data, j * frames[0].data.length));
  const palette2 = (0, import_gifenc.quantize)(sample, 256);
  const gif = (0, import_gifenc.GIFEncoder)();
  for (const f of frames) gif.writeFrame((0, import_gifenc.applyPalette)(f.data, palette2), f.w, f.h, { palette: palette2, delay: 100 });
  gif.finish();
  return Buffer.from(gif.bytes());
}
function upscale(b, k) {
  if (k === 1) return { w: b.w, h: b.h, data: new Uint8Array(b.data.buffer.slice(0)) };
  const w = b.w * k, h = b.h * k, out = new Uint8Array(w * h * 4);
  const src = new Uint32Array(b.data.buffer), dst = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / k) * b.w;
    for (let x = 0; x < w; x++) dst[y * w + x] = src[row + Math.floor(x / k)];
  }
  return { w, h, data: out };
}
var CROP_W = 192;
var CROP_H = 120;
function crop(b, layout) {
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (const t of layout.land) {
    const p = iso(t.gx, t.gy);
    x0 = Math.min(x0, p.x - 8);
    x1 = Math.max(x1, p.x + 8);
    y0 = Math.min(y0, p.y - 36);
    y1 = Math.max(y1, p.y + 22);
  }
  const k = Math.max(1, (x1 - x0 + 24) / CROP_W, (y1 - y0 + 16) / CROP_H);
  const w = Math.min(W, Math.round(CROP_W * k)), h = Math.min(H, Math.round(CROP_H * k));
  const sx = Math.max(0, Math.min(W - w, Math.round((x0 + x1) / 2 - w / 2)));
  const sy = Math.max(0, Math.min(H - h, Math.round((y0 + y1) / 2 - h / 2)));
  const out = new PixelBuffer(w, h);
  for (let y = 0; y < h; y++) out.data.set(b.data.subarray(((sy + y) * W + sx) * 4, ((sy + y) * W + sx + w) * 4), y * w * 4);
  return out;
}
var esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function gardenSVG(rec, opts) {
  const buf = gardenPNG(rec, { ...opts, scale: 2 });
  const png = buf.toString("base64");
  const p = rec.progression;
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const glow = themeById(opts.theme).glow.toString(16).padStart(6, "0");
  const sparkles = Array.from({ length: 10 }, (_, i) => {
    const x = w * 0.15 + i * 97 % (w * 0.7), y = h * 0.25 + i * 53 % (h * 0.6), d = 2 + i % 4;
    return `<rect x="${x}" y="${y}" width="4" height="4" fill="#${glow}"><animate attributeName="opacity" values="0;1;0" dur="${d}s" begin="${(i * 0.37).toFixed(2)}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;${i % 3 * 4 - 4} -10;0 0" dur="${d + 1}s" repeatCount="indefinite"/></rect>`;
  }).join("");
  const name = esc(rec.activity.login);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 44}" viewBox="0 0 ${w} ${h + 44}" role="img" aria-label="${name}'s DevGarden: Stage ${p.stage} ${esc(p.stageName)}, level ${p.level}">
<title>${name}'s DevGarden \u2014 Stage ${p.stage}: ${esc(p.stageName)}</title>
<rect width="100%" height="100%" rx="12" fill="#0b1f1a"/>
<image href="data:image/png;base64,${png}" width="${w}" height="${h}" style="image-rendering:pixelated"/>
${sparkles}
<g font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" fill="#e8fff2">
<text x="16" y="${h + 28}" font-weight="700">\u{1F331} ${name}</text>
<text x="${w / 2}" y="${h + 28}" text-anchor="middle" fill="#7dffb0">Stage ${p.stage} \xB7 ${esc(p.stageName)} \xB7 Lv ${p.level}</text>
<text x="${w - 16}" y="${h + 28}" text-anchor="end" fill="#9ab8ad">DevGarden</text>
</g></svg>`;
}

// src/lib/progression.ts
var METRIC_LABELS = {
  commits: "Public commits",
  activeDays: "Active days",
  longestStreak: "Longest streak (days)",
  ownedRepos: "Own repositories",
  mergedPRs: "Merged pull requests",
  externalMergedPRs: "PRs merged into others' repos",
  ownStars: "Stars on your own repos",
  languages: "Languages",
  collaborations: "Projects contributed to",
  releases: "Releases published"
};
var XP_RULES = [
  { metric: "commits", weight: 4, curve: "sqrt", why: "4 \xD7 \u221Acommits \u2014 diminishing returns, so commit spam barely moves the needle." },
  { metric: "activeDays", weight: 2, curve: "linear", cap: 365, why: "2 per day with any contribution: consistency beats volume." },
  { metric: "longestStreak", weight: 3, curve: "linear", cap: 100, why: "3 per day of your best streak (capped at 100)." },
  { metric: "ownedRepos", weight: 20, curve: "sqrt", why: "20 \xD7 \u221Arepositories you own (forks excluded)." },
  { metric: "mergedPRs", weight: 10, curve: "sqrt", why: "10 \xD7 \u221Amerged pull requests." },
  { metric: "externalMergedPRs", weight: 15, curve: "sqrt", why: "15 \xD7 \u221APRs merged into projects you don't own." },
  { metric: "ownStars", weight: 12, curve: "sqrt", why: "12 \xD7 \u221Astars on your own repositories." },
  { metric: "languages", weight: 25, curve: "linear", cap: 8, why: "25 per language (up to 8)." },
  { metric: "collaborations", weight: 20, curve: "linear", cap: 25, why: "20 per distinct external project (up to 25)." },
  { metric: "releases", weight: 15, curve: "sqrt", why: "15 \xD7 \u221Areleases shipped." }
];
var LEVEL_BASE = 3.5;
var LEVEL_EXP = 1.35;
var xpForLevel = (level) => Math.round(LEVEL_BASE * Math.pow(Math.max(0, level - 1), LEVEL_EXP));
var levelForXp = (xp) => Math.floor(Math.pow(Math.max(0, xp) / LEVEL_BASE, 1 / LEVEL_EXP)) + 1;
var STAGES = [
  { stage: 1, name: "Seed", minLevel: 1, blurb: "A humble beginning. Your first steps take root." },
  { stage: 2, name: "Sprout", minLevel: 11, blurb: "Activity brings new life. Your garden starts to grow." },
  { stage: 3, name: "Growing Garden", minLevel: 26, blurb: "Projects and contributions add plants, paths and water." },
  { stage: 4, name: "Flourishing Garden", minLevel: 51, blurb: "Mature trees, ponds, bridges and lanterns." },
  { stage: 5, name: "Enchanted Garden", minLevel: 101, blurb: "Rare glowing plants, waterfalls and creatures." },
  { stage: 6, name: "Living Paradise", minLevel: 201, blurb: "A complete, personal ecosystem." }
];
var stageForLevel = (level) => [...STAGES].reverse().find((s) => level >= s.minLevel).stage;
var OBJECT_RULES = {
  heartTree: {
    label: "Heart Tree",
    metric: "mergedPRs",
    thresholds: [0, 1, 3, 10, 40, 150],
    stages: ["Seedling", "Small plant", "Young tree", "Mature tree", "Flowering tree", "Ancient rare tree"],
    why: "Your central tree grows with merged pull requests."
  },
  grass: {
    label: "Meadow grass",
    metric: "commits",
    thresholds: [0, 15, 60, 250, 1e3, 4e3],
    stages: ["Tufts", "Sparse grass", "Lawn", "Lush lawn", "Wild meadow", "Ancient meadow"],
    why: "Grass density reflects garden vitality from commits."
  },
  flower: {
    label: "Flower",
    metric: "activeDays",
    thresholds: [1, 4, 10, 25, 60, 120],
    stages: ["Bud", "Small flower", "Blooming flower", "Flower cluster", "Rare flower", "Glowing flower"],
    why: "One flower is planted for every 4 active days; each matures as you keep showing up."
  },
  bush: {
    label: "Bush",
    metric: "commits",
    thresholds: [5, 30, 120, 400, 1500, 5e3],
    stages: ["Shoot", "Small bush", "Round bush", "Dense bush", "Berry bush", "Blossoming bush"],
    why: "Bushes sprout from commits (one per growing \u221Acommits)."
  },
  rock: {
    label: "Garden stone",
    metric: "ownedRepos",
    thresholds: [1, 3, 8, 15, 30, 60],
    stages: ["Pebble", "Stone", "Mossy stone", "Stone cluster", "Standing stone", "Glowing runestone"],
    why: "Stones mark the foundations you laid: repositories you own."
  },
  pond: {
    label: "Pond",
    metric: "commits",
    thresholds: [10, 50, 200, 600, 1500, 4e3],
    stages: ["Water patch", "Small pond", "Pond with lilies", "Pond with fish", "Decorative pond", "Waterfall ecosystem"],
    why: "Water flows as commits keep the garden alive."
  },
  lantern: {
    label: "Lantern",
    metric: "ownStars",
    thresholds: [1, 5, 20, 75, 300, 1e3],
    stages: ["Candle stone", "Post lantern", "Hanging lantern", "Stone lantern", "Twin lantern", "Spirit lantern"],
    why: "Lanterns light up as your own repositories earn stars."
  },
  collectible: {
    label: "Star collectible",
    metric: "ownStars",
    thresholds: [5, 15, 50, 150, 500, 2e3],
    stages: ["Bronze star", "Silver star", "Gold star", "Crystal star", "Radiant star", "Legendary star"],
    why: "Each repo with 5+ stars earns a collectible; rarity follows that repo's stars."
  },
  bridge: {
    label: "Bridge",
    metric: "externalMergedPRs",
    thresholds: [1, 3, 10, 30, 80, 200],
    stages: ["Plank", "Footbridge", "Railed bridge", "Arched bridge", "Lantern bridge", "Grand bridge"],
    why: "Bridges connect you to other projects: PRs merged into repos you don't own."
  },
  bench: {
    label: "Community bench",
    metric: "externalMergedPRs",
    thresholds: [1, 2, 4, 8, 15, 30],
    stages: ["Log seat", "Bench", "Carved bench", "Bench with planter", "Lantern bench", "Golden bench"],
    why: "One bench per external project you've had a PR merged into; it grows with PRs to that project."
  },
  board: {
    label: "Community board",
    metric: "collaborations",
    thresholds: [3, 5, 8, 12, 18, 25],
    stages: ["Sign post", "Notice board", "Busy board", "Flag board", "Banner board", "Community pavilion"],
    why: "A community board rises once you've contributed to 3+ external projects."
  },
  fountain: {
    label: "Fountain",
    metric: "releases",
    thresholds: [1, 3, 8, 20, 50, 120],
    stages: ["Spring", "Stone basin", "Fountain", "Tiered fountain", "Grand fountain", "Celestial fountain"],
    why: "Shipping releases fills the fountain."
  },
  gazebo: {
    label: "Gazebo",
    metric: "releases",
    thresholds: [5, 12, 30, 60, 120, 250],
    stages: ["Frame", "Pergola", "Gazebo", "Lantern gazebo", "Blossom gazebo", "Pagoda"],
    why: "A gazebo is built after 5 releases and keeps expanding."
  },
  shrine: {
    label: "Polyglot shrine",
    metric: "languages",
    thresholds: [3, 4, 5, 6, 8, 10],
    stages: ["Stone marker", "Small shrine", "Shrine", "Torii shrine", "Glowing shrine", "Celestial shrine"],
    why: "Writing in 3+ languages raises a shrine to your diverse ecosystem."
  },
  seasons: {
    label: "Seasonal life",
    metric: "longestStreak",
    thresholds: [2, 5, 10, 21, 45, 90],
    stages: ["Breeze", "Drifting leaves", "Butterflies", "Falling petals", "Fireflies", "Aurora"],
    why: "Contribution streaks bring seasonal effects and creatures."
  }
};
var stageOf = (value, t) => t.filter((x) => value >= x).length;
var nextOf = (value, t) => t.find((x) => value < x) ?? null;
var ACHIEVEMENTS = [
  { id: "first-seed", name: "First Seed", description: "Own a public repository.", icon: "\u{1F331}", test: (m) => m.ownedRepos >= 1 },
  { id: "green-thumb", name: "Green Thumb", description: "100 public commits.", icon: "\u{1F33F}", test: (m) => m.commits >= 100 },
  { id: "consistent", name: "Consistent Gardener", description: "30 active days.", icon: "\u{1F4C5}", test: (m) => m.activeDays >= 30 },
  { id: "week-streak", name: "Seven Suns", description: "A 7-day contribution streak.", icon: "\u2600\uFE0F", test: (m) => m.longestStreak >= 7 },
  { id: "month-streak", name: "Moon Cycle", description: "A 30-day contribution streak.", icon: "\u{1F319}", test: (m) => m.longestStreak >= 30 },
  { id: "first-merge", name: "First Graft", description: "First merged pull request.", icon: "\u{1F500}", test: (m) => m.mergedPRs >= 1 },
  { id: "bridge-builder", name: "Bridge Builder", description: "A PR merged into someone else's project.", icon: "\u{1F309}", test: (m) => m.externalMergedPRs >= 1 },
  { id: "community", name: "Community Grove", description: "Contributed to 5 external projects.", icon: "\u{1F91D}", test: (m) => m.collaborations >= 5 },
  { id: "stargazer", name: "Stargazer", description: "10 stars on your own repos.", icon: "\u2B50", test: (m) => m.ownStars >= 10 },
  { id: "constellation", name: "Constellation", description: "100 stars on your own repos.", icon: "\u{1F31F}", test: (m) => m.ownStars >= 100 },
  { id: "shipper", name: "Shipper", description: "Published a release.", icon: "\u{1F680}", test: (m) => m.releases >= 1 },
  { id: "polyglot", name: "Polyglot", description: "5 languages across your repos.", icon: "\u{1F5FA}\uFE0F", test: (m) => m.languages >= 5 },
  { id: "century", name: "Century Merge", description: "100 merged pull requests.", icon: "\u{1F4AF}", test: (m) => m.mergedPRs >= 100 },
  { id: "architect", name: "Landscape Architect", description: "Own 25 repositories.", icon: "\u{1F3D7}\uFE0F", test: (m) => m.ownedRepos >= 25 }
];
var METRICS_VERSION = 2;
function metricsOf(a) {
  const t = a.totals;
  return {
    commits: t.commits,
    activeDays: t.activeDays,
    longestStreak: t.longestStreak,
    ownedRepos: t.ownedRepos,
    mergedPRs: t.mergedPRs,
    externalMergedPRs: t.externalMergedPRs,
    ownStars: t.ownStars,
    languages: t.languages.length,
    collaborations: t.collaborationRepos?.length ?? null,
    releases: t.releases
  };
}
var MAX_SECTIONS = 12;
function repoTreeStage(r) {
  const rel = r.releases ?? 0;
  const checks = [
    [r.sizeKb >= 50, "has real code (50 KB+)"],
    [r.stars >= 1 || rel >= 1, "earned a first star or release"],
    [r.stars >= 10, "reached 10 stars"],
    [r.stars >= 50 || rel >= 5, "reached 50 stars or 5 releases"],
    [r.stars >= 250, "reached 250 stars"]
  ];
  const met = checks.filter(([ok]) => ok);
  return {
    stage: 1 + met.length,
    reasons: [`Planted when you created ${r.name} (${r.createdAt.slice(0, 10)}).`, ...met.map(([, why]) => `Grew because it ${why}.`)],
    unmet: checks.filter(([ok]) => !ok).map(([, why]) => why)
  };
}
var sectionScore = (r) => r.stars * 10 + (r.releases ?? 0) * 5 + Math.log2(1 + r.sizeKb) + Date.parse(r.pushedAt) / 864e5 / 3650;
function counted(kind, key, value, count, every, biomes) {
  const rule = OBJECT_RULES[key];
  return Array.from({ length: count }, (_, i) => {
    const own = value - i * every;
    const stage = Math.max(1, stageOf(own, rule.thresholds));
    const next = nextOf(own, rule.thresholds);
    return {
      id: `${kind}-${i}`,
      kind,
      stage,
      stageName: rule.stages[stage - 1],
      label: rule.label,
      biome: biomes[i % biomes.length],
      metric: rule.metric,
      value,
      nextAt: next === null ? null : next + i * every,
      reasons: [rule.why, `Unlocked at ${i * every || rule.thresholds[0]} ${METRIC_LABELS[rule.metric].toLowerCase()}.`]
    };
  });
}
function computeProgression(a, prev) {
  const current = metricsOf(a);
  const peaks = {};
  for (const k of Object.keys(current)) peaks[k] = Math.max(current[k] ?? 0, prev?.peaks[k] ?? 0);
  const breakdown = XP_RULES.map((r) => {
    const v = Math.min(peaks[r.metric], r.cap ?? Infinity);
    const xp2 = Math.round(r.weight * (r.curve === "sqrt" ? Math.sqrt(v) : v));
    return { metric: r.metric, label: METRIC_LABELS[r.metric], value: peaks[r.metric], xp: xp2, why: r.why, available: current[r.metric] !== null };
  });
  const xp = breakdown.reduce((n, l) => n + l.xp, 0);
  const level = Math.max(levelForXp(xp), prev?.level ?? 1);
  const stage = stageForLevel(level);
  const langs = a.totals.languages;
  const biomeMap = /* @__PURE__ */ new Map();
  for (const l of langs) {
    const b = biomeFor(l.name);
    const e = biomeMap.get(b.id) ?? { b, weight: 0, languages: [] };
    e.weight += l.repos;
    e.languages.push(l.name);
    biomeMap.set(b.id, e);
  }
  const biomes = [...biomeMap.values()].sort((x, y) => y.weight - x.weight).map((e) => ({ id: e.b.id, name: e.b.name, weight: e.weight, languages: e.languages }));
  const mainBiome = biomes[0]?.id ?? "meadow";
  const biomeIds = biomes.length ? biomes.map((b) => b.id) : ["meadow"];
  const objects = [];
  const R = OBJECT_RULES;
  const single = (kind, key, biome = mainBiome) => {
    const rule = R[key];
    const value = peaks[rule.metric];
    const s = stageOf(value, rule.thresholds);
    if (s === 0) return;
    objects.push({
      id: kind,
      kind,
      stage: s,
      stageName: rule.stages[s - 1],
      label: rule.label,
      biome,
      metric: rule.metric,
      value,
      nextAt: nextOf(value, rule.thresholds),
      reasons: [rule.why, `You have ${value} ${METRIC_LABELS[rule.metric].toLowerCase()}.`]
    });
  };
  single("heartTree", "heartTree");
  single("grass", "grass");
  single("pond", "pond");
  single("bridge", "bridge");
  single("board", "board");
  single("fountain", "fountain");
  single("gazebo", "gazebo");
  single("shrine", "shrine");
  const sectionRepos = [...a.repos].sort((x, y) => sectionScore(y) - sectionScore(x)).slice(0, MAX_SECTIONS);
  const sections = sectionRepos.map((r) => ({ repo: r.name, biome: biomeFor(isAiRepo(r) ? "AI/ML" : r.language).id }));
  sectionRepos.forEach((r, i) => {
    const { stage: s, reasons } = repoTreeStage(r);
    objects.push({
      id: `repo:${r.name}`,
      kind: "repoTree",
      stage: s,
      stageName: R.heartTree.stages[s - 1],
      label: r.name,
      biome: sections[i].biome,
      metric: "repo",
      value: r.stars,
      nextAt: null,
      ref: r.name,
      reasons: [...reasons, `${r.stars} \u2605 \xB7 ${r.releases ?? "?"} releases \xB7 ${r.language ?? "no primary language"}`]
    });
  });
  objects.push(...counted("flower", "flower", peaks.activeDays, Math.min(48, Math.ceil(peaks.activeDays / 4)), 4, biomeIds));
  objects.push(...counted("bush", "bush", peaks.commits, Math.min(14, Math.floor(Math.sqrt(peaks.commits) / 2.5)), 25, biomeIds));
  objects.push(...counted("rock", "rock", peaks.ownedRepos, Math.min(8, Math.ceil(peaks.ownedRepos / 3)), 3, biomeIds));
  objects.push(
    ...counted("lantern", "lantern", peaks.ownStars, peaks.ownStars > 0 ? Math.min(8, 1 + Math.floor(Math.log2(peaks.ownStars + 1))) : 0, 10, [mainBiome])
  );
  for (const r of [...a.repos].filter((r2) => r2.stars >= 5).sort((x, y) => y.stars - x.stars).slice(0, 6)) {
    const s = stageOf(r.stars, R.collectible.thresholds);
    objects.push({
      id: `star:${r.name}`,
      kind: "collectible",
      stage: s,
      stageName: R.collectible.stages[s - 1],
      label: `${r.name} star`,
      biome: biomeFor(r.language).id,
      metric: "ownStars",
      value: r.stars,
      nextAt: nextOf(r.stars, R.collectible.thresholds),
      ref: r.name,
      reasons: [R.collectible.why, `${r.name} has ${r.stars} stars.`]
    });
  }
  const collab = a.totals.collaborationRepos ?? [];
  for (const repo of collab.slice(0, 6)) {
    const rule = R.bench;
    const s = Math.max(1, Math.min(stageOf(peaks.externalMergedPRs / Math.max(1, collab.length), rule.thresholds), 6));
    objects.push({
      id: `bench:${repo}`,
      kind: "bench",
      stage: s,
      stageName: rule.stages[s - 1],
      label: `Bench for ${repo}`,
      biome: mainBiome,
      metric: "externalMergedPRs",
      value: peaks.externalMergedPRs,
      nextAt: null,
      ref: repo,
      reasons: [rule.why, `You had a pull request merged into ${repo}.`]
    });
  }
  if (prev) {
    const byId = new Map(objects.map((o) => [o.id, o]));
    for (const old of prev.objects) {
      const now = byId.get(old.id);
      if (!now) objects.push({ ...old, legacy: true, reasons: [...old.reasons.filter((r) => !r.startsWith("Kept")), "Kept: earned earlier \u2014 gardens never shrink."] });
      else if (old.stage > now.stage) Object.assign(now, { stage: old.stage, stageName: old.stageName });
    }
  }
  const last = a.totals.lastActiveDate;
  const since = last ? Math.floor((Date.parse(a.fetchedAt) - Date.parse(last + "T00:00:00Z")) / 864e5) : null;
  const mood = since !== null && since <= 1 ? { kind: "fresh", text: "Fresh blooms: you contributed in the last day." } : since !== null && since <= 7 ? { kind: "growing", text: `Growing: last contribution ${since} days ago.` } : { kind: "resting", text: "Resting quietly. Gardens never shrink, they wait for you." };
  const seasons = stageOf(peaks.longestStreak, R.seasons.thresholds);
  return {
    version: METRICS_VERSION,
    xp,
    level,
    levelFloorXp: xpForLevel(level),
    nextLevelXp: xpForLevel(level + 1),
    stage,
    stageName: STAGES[stage - 1].name,
    breakdown,
    peaks,
    objects,
    achievements: ACHIEVEMENTS.filter((x) => x.test(peaks)).map((x) => x.id),
    ambient: Math.max(seasons, stage - 1),
    mainBiome,
    biomes,
    sections,
    mood
  };
}
function diffMilestones(prev, next, prevLevel, date) {
  const out = [];
  const before = new Map((prev ?? []).map((o) => [o.id, o.stage]));
  if (prevLevel !== void 0 && stageForLevel(prevLevel) < next.stage)
    out.push({ id: `stage@${next.stage}`, date, text: `Garden evolved to Stage ${next.stage} \u2014 ${next.stageName}` });
  for (const o of next.objects) {
    if (o.kind === "flower" || o.kind === "bush" || o.kind === "rock") continue;
    const b = before.get(o.id);
    if (b === void 0) out.push({ id: `${o.id}@${o.stage}`, date, text: `${o.label} appeared (${o.stageName})` });
    else if (o.stage > b) out.push({ id: `${o.id}@${o.stage}`, date, text: `${o.label} grew into ${o.stageName}` });
  }
  return out;
}

// src/lib/store.ts
import path from "node:path";
var DIR = path.join(process.cwd(), ".data", "gardens");

// src/lib/service.ts
var REFRESH_THROTTLE = 15 * 6e4;
function buildRecord(username, activity, prev) {
  const u = username.toLowerCase();
  const p0 = prev?.progression.version === METRICS_VERSION ? prev.progression : void 0;
  const progression = computeProgression(activity, p0 ? { peaks: p0.peaks, objects: p0.objects, level: p0.level } : void 0);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const date = now.slice(0, 10);
  const seen = new Set(prev?.milestones.map((m) => m.id));
  const fresh = prev && p0 ? diffMilestones(p0.objects, progression, p0.level, date).filter((m) => !seen.has(m.id)) : prev ? [] : [{ id: "planted", date, text: `Garden planted at Stage ${progression.stage} \u2014 ${progression.stageName}` }];
  const snapshots = (prev?.snapshots ?? []).filter((s) => s.date !== date);
  const scope = [METRICS_VERSION, activity.coverage.calendar, activity.totals.commitsScope ?? "none", activity.coverage.authenticated ? "token" : "anon", ...progression.breakdown.filter((b) => !b.available).map((b) => `-${b.metric}`)].join("|");
  snapshots.push({ date, xp: progression.xp, level: progression.level, stage: progression.stage, scope });
  return {
    username: u,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    activity,
    progression,
    milestones: [...fresh, ...prev?.milestones ?? []].slice(0, 60),
    snapshots: snapshots.slice(-400)
  };
}
function sameGarden(a, b) {
  const key = ({ progression: { mood, ...growth }, milestones, snapshots }) => JSON.stringify([growth, mood?.kind, milestones, { ...snapshots.at(-1), date: "" }]);
  return key(a) === key(b);
}

// src/lib/readme.ts
var START = "<!-- devgarden:start -->";
var END = "<!-- devgarden:end -->";
function updateReadme(text, block) {
  const at = (marker) => {
    const found = [...text.matchAll(new RegExp(`^[^\\S\\n]*${marker}[^\\S\\n]*$`, "gm"))];
    return found.length === 1 ? { start: found[0].index, end: found[0].index + found[0][0].length } : null;
  };
  const s = at(START), e = at(END);
  if (!s || !e || e.start < s.start) throw new Error(`README must contain ${START} and then ${END}, each exactly once on its own line`);
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  return text.slice(0, text.indexOf("\n", s.end) + 1) + block.split("\n").join(eol) + eol + text.slice(e.start);
}

// src/cli/devgarden.ts
function parse(argv) {
  const o = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      pos.push(a);
      continue;
    }
    const [k, v] = a.slice(2).split("=", 2);
    if (v !== void 0) o[k] = v;
    else if (k === "night" || k === "help") o[k] = true;
    else if (i + 1 < argv.length) o[k] = argv[++i];
    else throw new Error(`--${k} needs a value`);
  }
  return { o, pos };
}
var fail = (msg) => {
  console.error(`devgarden: ${msg}`);
  process.exit(1);
};
async function main() {
  const { o, pos } = parse(process.argv.slice(2));
  if (o.help || pos.length !== 1)
    return console.log("usage: devgarden <login> [--out dir] [--theme id] [--night] [--scale 1-4] [--frames 6-48] [--readme path] [--site url]");
  const login = pos[0];
  if (!USERNAME_RE.test(login)) fail(`"${login}" is not a valid GitHub username`);
  const theme = String(o.theme ?? "classic");
  if (!THEMES.some((t) => t.id === theme)) fail(`unknown theme "${theme}" (use ${THEMES.map((t) => t.id).join(", ")})`);
  const scale = Number(o.scale ?? 2);
  if (!(scale >= 1 && scale <= 4)) fail("--scale must be 1 through 4");
  const out = String(o.out ?? "devgarden");
  if (!out.trim()) fail("--out must not be empty");
  if (!process.env.GITHUB_TOKEN && process.env.GH_TOKEN) process.env.GITHUB_TOKEN = process.env.GH_TOKEN;
  if (!process.env.GITHUB_TOKEN) console.warn("devgarden: no GITHUB_TOKEN; using the anonymous rate limit and 90 days of events");
  const statePath = path2.join(out, "garden.json");
  const prev = await readFile(statePath, "utf8").then((s) => JSON.parse(s), () => null);
  const activity = await fetchGitHubActivity(login).catch((e) => fail(e instanceof GitHubError ? e.message : String(e)));
  const rec = buildRecord(login, activity, prev);
  const opts = { theme, night: Boolean(o.night), scale };
  await mkdir(out, { recursive: true });
  await Promise.all([
    writeFile(path2.join(out, "garden.gif"), gardenGIF(rec, { ...opts, frames: Number(o.frames ?? 30) })),
    writeFile(path2.join(out, "garden.png"), gardenPNG(rec, opts)),
    writeFile(path2.join(out, "garden.svg"), gardenSVG(rec, opts)),
    ...prev && sameGarden(prev, rec) ? [] : [writeFile(statePath, JSON.stringify(rec))]
  ]);
  const p = rec.progression;
  const line = [
    `\u{1F331} Stage ${p.stage} \xB7 ${p.stageName}`,
    `Lv ${p.level}`,
    p.mood?.kind === "fresh" ? "\u2728 fresh blooms today" : p.mood?.kind === "growing" ? "\u{1F33F} growing" : "\u{1F319} resting",
    rec.activity.totals.longestStreak ? `${rec.activity.totals.longestStreak}-day best streak` : null,
    `${rec.activity.totals.ownedRepos} repos`
  ].filter(Boolean).join(" \xB7 ");
  console.log(line);
  if (o.readme) {
    const readme = String(o.readme);
    const img = path2.posix.join(out.split(path2.sep).join("/"), "garden.gif");
    const site = o.site ? String(o.site).replace(/\/$/, "") : null;
    const pic = `<img src="${img}" width="100%" alt="${login}'s DevGarden: Stage ${p.stage} ${p.stageName}" />`;
    const block = [site ? `<a href="${site}/u/${login}">${pic}</a>` : pic, "", `<sub>${line}</sub>`].join("\n");
    const text = await readFile(readme, "utf8").catch(() => fail(`cannot read ${readme}`));
    try {
      await writeFile(readme, updateReadme(text, block));
    } catch (e) {
      fail(e.message);
    }
  }
  const known = new Set(prev?.milestones.map((m) => m.id));
  for (const m of rec.milestones) if (!known.has(m.id)) console.log(`  + ${m.text}`);
}
main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
