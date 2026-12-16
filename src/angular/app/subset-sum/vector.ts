/** Um vetor de inteiros, imutável: as operações devolvem um vetor novo. */
export class Vector {
  private constructor(private readonly values: readonly bigint[]) {}

  static of(values: readonly bigint[]): Vector {
    return new Vector([...values]);
  }

  static zero(dimension: number): Vector {
    return new Vector(Array.from({ length: dimension }, () => 0n));
  }

  get dimension(): number {
    return this.values.length;
  }

  isZero(): boolean {
    return this.values.every(x => x === 0n);
  }

  add(v: Vector): Vector {
    return this.combine(v, (x, y) => x + y);
  }

  subtract(v: Vector): Vector {
    return this.combine(v, (x, y) => x - y);
  }

  negate(): Vector {
    return new Vector(this.values.map(x => -x));
  }

  /** `true` se `lower <= this <= upper` em todas as coordenadas. */
  between(lower: Vector, upper: Vector): boolean {
    return this.values.every((x, i) => lower.at(i) <= x && x <= upper.at(i));
  }

  /** O maior valor de cada coordenada. */
  max(v: Vector): Vector {
    return this.combine(v, (x, y) => x > y ? x : y);
  }

  /** O menor valor de cada coordenada. */
  min(v: Vector): Vector {
    return this.combine(v, (x, y) => x < y ? x : y);
  }

  /** A norma do máximo: o maior valor absoluto entre as coordenadas. */
  maxNorm(): bigint {
    return this.values.reduce((m, x) => {
      const abs = x < 0n ? -x : x;
      return abs > m ? abs : m;
    }, 0n);
  }

  private combine(v: Vector, op: (x: bigint, y: bigint) => bigint): Vector {
    return new Vector(this.values.map((x, i) => op(x, v.at(i))));
  }

  private at(i: number): bigint {
    const x = this.values[i];
    if (x === undefined) throw new Error(`Vetores de tamanhos diferentes: falta a coordenada ${i}`);
    return x;
  }
}
