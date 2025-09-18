/**
 * Hash-based pseudo-random number generator
 * Based on the original Art Blocks implementation
 */
export class Random {
  constructor(seed = "0x0000000000000000000000000000000000000000000000000000000000000000") {
    this.useA = false;
    
    let prngFunction = function(seed) {
      let a = parseInt(seed.substring(0, 8), 16);
      let b = parseInt(seed.substring(8, 16), 16);
      let c = parseInt(seed.substring(16, 24), 16);
      let d = parseInt(seed.substring(24, 32), 16);
      
      return function() {
        a |= 0; b |= 0; c |= 0; d |= 0;
        let t = (a + b | 0) + d | 0;
        d = d + 1 | 0;
        a = b ^ b >>> 9;
        b = c + (c << 3) | 0;
        c = c << 21 | c >>> 11;
        c = c + t | 0;
        return (t >>> 0) / 4294967296;
      };
    };

    this.prngA = new prngFunction(seed.substring(2, 34));
    this.prngB = new prngFunction(seed.substring(34, 66));
    
    // Warm up the generators
    for (let i = 0; i < 1000000; i += 2) {
      this.prngA();
      this.prngB();
    }
  }

  random_dec() {
    this.useA = !this.useA;
    return this.useA ? this.prngA() : this.prngB();
  }

  random_num(min, max) {
    return min + (max - min) * this.random_dec();
  }

  random_int(min, max) {
    return Math.floor(this.random_num(min, max + 1));
  }

  random_bool(probability) {
    return this.random_dec() < probability;
  }

  random_choice(array) {
    return array[this.random_int(0, array.length - 1)];
  }
}


