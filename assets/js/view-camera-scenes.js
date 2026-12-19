/* Three procedural 3D test scenes for the Large Format View Camera Simulator
 * Vertex format: [x, y, z, nx, ny, nz, r, g, b, u, v, matId] (12 floats/vertex)
 * Material IDs:
 *  0 = solid plaster/painted
 *  1 = ashlar stone masonry
 *  2 = architectural mullioned glazing
 *  3 = street flagstone pavers
 *  4 = gallery checkered marble floor
 *  5 = physical ray-traced mirror
 *  6 = tabletop studio grid mat
 *  7 = framed gallery monochrome print
 *  8 = precision studio calibration target
 *  9 = ceramic / metallic studio object
 */
(function (global) {
  'use strict';

  function MeshBuilder() {
    this.data = [];
  }

  MeshBuilder.prototype.pushTri = function (p0, p1, p2, n, col, uv0, uv1, uv2, matId) {
    var d = this.data;
    d.push(
      p0[0], p0[1], p0[2], n[0], n[1], n[2], col[0], col[1], col[2], uv0[0], uv0[1], matId,
      p1[0], p1[1], p1[2], n[0], n[1], n[2], col[0], col[1], col[2], uv1[0], uv1[1], matId,
      p2[0], p2[1], p2[2], n[0], n[1], n[2], col[0], col[1], col[2], uv2[0], uv2[1], matId
    );
  };

  // Quad given counter-clockwise corners looking at front face
  MeshBuilder.prototype.addQuad = function (p0, p1, p2, p3, col, matId, uScale, vScale) {
    var ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    var vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
    var nx = uy * vz - uz * vy;
    var ny = uz * vx - ux * vz;
    var nz = ux * vy - uy * vx;
    var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    var n = [nx / len, ny / len, nz / len];
    var us = uScale || 1;
    var vs = vScale || 1;
    this.pushTri(p0, p1, p2, n, col, [0, 0], [us, 0], [us, vs], matId || 0);
    this.pushTri(p0, p2, p3, n, col, [0, 0], [us, vs], [0, vs], matId || 0);
  };

  // Axis-aligned box centered at (cx, cy, cz) with size (sx, sy, sz)
  MeshBuilder.prototype.addBox = function (cx, cy, cz, sx, sy, sz, col, matId, uvPerMeter) {
    var hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    var x0 = cx - hx, x1 = cx + hx;
    var y0 = cy - hy, y1 = cy + hy;
    var z0 = cz - hz, z1 = cz + hz;
    var uvm = uvPerMeter || 0;
    var m = matId || 0;

    // Front (+Z)
    this.addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, m, uvm ? sx * uvm : 1, uvm ? sy * uvm : 1);
    // Back (-Z)
    this.addQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, m, uvm ? sx * uvm : 1, uvm ? sy * uvm : 1);
    // Right (+X)
    this.addQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, m, uvm ? sz * uvm : 1, uvm ? sy * uvm : 1);
    // Left (-X)
    this.addQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, m, uvm ? sz * uvm : 1, uvm ? sy * uvm : 1);
    // Top (+Y)
    this.addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, m, uvm ? sx * uvm : 1, uvm ? sz * uvm : 1);
    // Bottom (-Y)
    this.addQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, m, uvm ? sx * uvm : 1, uvm ? sz * uvm : 1);
  };

  // Vertical cylinder / tapered bottle from y0 to y1
  MeshBuilder.prototype.addCylinder = function (cx, cz, y0, y1, rBottom, rTop, segs, col, matId) {
    var m = matId || 9;
    var d = this.data;
    var dy = y1 - y0;
    var dr = rBottom - rTop;
    var slopeLen = Math.sqrt(dy * dy + dr * dr) || 1;
    var nySlope = dr / slopeLen;
    var nrSlope = dy / slopeLen;

    for (var i = 0; i < segs; i++) {
      var a0 = (i / segs) * Math.PI * 2;
      var a1 = ((i + 1) / segs) * Math.PI * 2;
      var c0 = Math.cos(a0), s0 = Math.sin(a0);
      var c1 = Math.cos(a1), s1 = Math.sin(a1);

      var b0 = [cx + c0 * rBottom, y0, cz + s0 * rBottom];
      var b1 = [cx + c1 * rBottom, y0, cz + s1 * rBottom];
      var t0 = [cx + c0 * rTop,    y1, cz + s0 * rTop];
      var t1 = [cx + c1 * rTop,    y1, cz + s1 * rTop];

      var n0 = [c0 * nrSlope, nySlope, s0 * nrSlope];
      var n1 = [c1 * nrSlope, nySlope, s1 * nrSlope];

      // Side quad (counter-clockwise outward winding, smooth normals)
      var u0 = i / segs, u1 = (i + 1) / segs;
      d.push(
        b0[0], b0[1], b0[2], n0[0], n0[1], n0[2], col[0], col[1], col[2], u0, 0, m,
        t1[0], t1[1], t1[2], n1[0], n1[1], n1[2], col[0], col[1], col[2], u1, 1, m,
        b1[0], b1[1], b1[2], n1[0], n1[1], n1[2], col[0], col[1], col[2], u1, 0, m,

        b0[0], b0[1], b0[2], n0[0], n0[1], n0[2], col[0], col[1], col[2], u0, 0, m,
        t0[0], t0[1], t0[2], n0[0], n0[1], n0[2], col[0], col[1], col[2], u0, 1, m,
        t1[0], t1[1], t1[2], n1[0], n1[1], n1[2], col[0], col[1], col[2], u1, 1, m
      );

      // Top cap
      if (rTop > 0.0005) {
        this.pushTri([cx, y1, cz], t1, t0, [0, 1, 0], col, [0.5, 0.5], [0.5 + c1 * 0.5, 0.5 + s1 * 0.5], [0.5 + c0 * 0.5, 0.5 + s0 * 0.5], m);
      }
    }
  };

  // Rectangular pyramid / spire from base at y0 to apex at y1
  MeshBuilder.prototype.addPyramid = function (cx, cz, y0, y1, sx, sz, col, matId) {
    var hx = sx * 0.5, hz = sz * 0.5;
    var apex = [cx, y1, cz];
    var pFL = [cx - hx, y0, cz + hz];
    var pFR = [cx + hx, y0, cz + hz];
    var pBR = [cx + hx, y0, cz - hz];
    var pBL = [cx - hx, y0, cz - hz];
    var m = matId || 0;

    var faces = [
      [pFL, pFR, apex],
      [pFR, pBR, apex],
      [pBR, pBL, apex],
      [pBL, pFL, apex]
    ];
    for (var i = 0; i < faces.length; i++) {
      var a = faces[i][0], b = faces[i][1], c = faces[i][2];
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      var nx = uy * vz - uz * vy;
      var ny = uz * vx - ux * vz;
      var nz = ux * vy - uy * vx;
      var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      this.pushTri(a, b, c, [nx / l, ny / l, nz / l], col, [0, 0], [1, 0], [0.5, 1], m);
    }
  };

  // Triangular classical pediment facing +Z
  MeshBuilder.prototype.addPediment = function (cx, y0, zFront, width, height, depth, col, matId) {
    var hw = width * 0.5;
    var m = matId || 1;
    var fl = [cx - hw, y0, zFront];
    var fr = [cx + hw, y0, zFront];
    var ft = [cx, y0 + height, zFront];
    var bl = [cx - hw, y0, zFront - depth];
    var br = [cx + hw, y0, zFront - depth];
    var bt = [cx, y0 + height, zFront - depth];

    this.pushTri(fl, fr, ft, [0, 0, 1], col, [0, 0], [width, 0], [width * 0.5, height], m);
    this.pushTri(br, bl, bt, [0, 0, -1], col, [0, 0], [width, 0], [width * 0.5, height], m);
    this.addQuad(fl, ft, bt, bl, col, m, 1, 1);
    this.addQuad(ft, fr, br, bt, col, m, 1, 1);
  };

  MeshBuilder.prototype.build = function () {
    return {
      vertices: new Float32Array(this.data),
      vertexCount: this.data.length / 12
    };
  };

  // =========================================================================
  // SCENE 1: CATHEDRAL & URBAN AVENUE (Front Rise, Pitch Up + Rear Tilt)
  // =========================================================================
  function buildCathedralScene() {
    var mb = new MeshBuilder();
    var stoneLight = [0.82, 0.78, 0.71];
    var stoneWarm  = [0.76, 0.71, 0.63];
    var stoneTrim  = [0.88, 0.85, 0.79];
    var stoneDark  = [0.54, 0.51, 0.46];
    var copperRoof = [0.30, 0.49, 0.45];
    var slateRoof  = [0.27, 0.30, 0.34];
    var brickLeft  = [0.68, 0.48, 0.40];
    var stuccoR    = [0.78, 0.73, 0.65];
    var woodDoor   = [0.32, 0.22, 0.16];
    var lampIron   = [0.18, 0.20, 0.22];

    // Paved street & sidewalks
    mb.addQuad([-24, 0, 8], [24, 0, 8], [24, 0, -40], [-24, 0, -40], [0.52, 0.51, 0.49], 3, 28, 30);
    // Left & right raised sidewalks
    mb.addBox(-8.5, 0.08, -9, 5.2, 0.16, 34, [0.66, 0.65, 0.62], 3, 0.8);
    mb.addBox( 8.5, 0.08, -9, 5.2, 0.16, 34, [0.66, 0.65, 0.62], 3, 0.8);

    // Grand Cathedral Facade at z = -18.5 m
    var cz = -18.5;
    // Steps
    mb.addBox(0, 0.14, cz + 1.4, 7.6, 0.28, 2.2, stoneDark, 1, 0.8);
    mb.addBox(0, 0.40, cz + 1.0, 6.4, 0.26, 1.5, stoneWarm, 1, 0.8);
    // Main cathedral body
    mb.addBox(0, 4.35, cz - 1.5, 10.6, 8.7, 3.6, stoneLight, 1, 0.55);
    // Side aisles slightly recessed
    mb.addBox(-7.0, 3.3, cz - 2.0, 3.6, 6.6, 3.0, stoneWarm, 1, 0.55);
    mb.addBox( 7.0, 3.3, cz - 2.0, 3.6, 6.6, 3.0, stoneWarm, 1, 0.55);

    // Horizontal cornices & stringcourses
    mb.addBox(0, 4.15, cz + 0.42, 11.1, 0.34, 0.50, stoneTrim, 0);
    mb.addBox(0, 8.55, cz + 0.46, 11.3, 0.44, 0.60, stoneTrim, 0);
    // Classical pediment above cornice
    mb.addPediment(0, 8.77, cz + 0.36, 10.8, 1.85, 2.4, stoneWarm, 1);

    // Six crisp vertical pilasters (ideal for judging vertical parallelism!)
    var pilasterXs = [-4.8, -2.8, -1.35, 1.35, 2.8, 4.8];
    for (var i = 0; i < pilasterXs.length; i++) {
      var px = pilasterXs[i];
      mb.addBox(px, 4.4, cz + 0.38, 0.46, 8.2, 0.36, stoneTrim, 1, 0.7);
      mb.addBox(px, 0.62, cz + 0.42, 0.62, 0.52, 0.48, stoneDark, 0); // Plinth
      mb.addBox(px, 8.25, cz + 0.42, 0.64, 0.32, 0.48, stoneTrim, 0); // Capital
    }

    // Central grand portal doorway
    mb.addBox(0, 2.15, cz + 0.35, 2.15, 3.25, 0.30, stoneDark, 0);
    mb.addBox(0, 2.05, cz + 0.42, 1.75, 2.95, 0.22, woodDoor, 0);
    // Upper central rose / lancet window
    mb.addBox(0, 6.25, cz + 0.35, 2.15, 3.1, 0.28, stoneDark, 0);
    mb.addBox(0, 6.25, cz + 0.42, 1.75, 2.7, 0.20, [0.22, 0.28, 0.36], 2);

    // Flanking lower & upper windows
    var winXs = [-3.8, 3.8];
    for (var w = 0; w < winXs.length; w++) {
      var wx = winXs[w];
      mb.addBox(wx, 2.4, cz + 0.35, 1.15, 2.2, 0.26, stoneDark, 0);
      mb.addBox(wx, 2.4, cz + 0.42, 0.88, 1.9, 0.18, [0.20, 0.26, 0.34], 2);
      mb.addBox(wx, 6.2, cz + 0.35, 1.15, 2.5, 0.26, stoneDark, 0);
      mb.addBox(wx, 6.2, cz + 0.42, 0.88, 2.2, 0.18, [0.20, 0.26, 0.34], 2);
    }

    // Tall Central Bell Tower & Verdigris Copper Spire (rising up to y = 14.6 m)
    mb.addBox(0, 10.2, cz - 0.9, 3.3, 3.3, 3.1, stoneLight, 1, 0.6);
    // Corner buttress strips on tower
    mb.addBox(-1.58, 10.2, cz + 0.67, 0.32, 3.2, 0.24, stoneTrim, 0);
    mb.addBox( 1.58, 10.2, cz + 0.67, 0.32, 3.2, 0.24, stoneTrim, 0);
    // Belfry tall arched window & clock dial
    mb.addBox(0, 10.85, cz + 0.69, 1.05, 1.35, 0.18, [0.16, 0.18, 0.21], 2);
    mb.addBox(0, 9.45, cz + 0.69, 0.96, 0.96, 0.14, [0.94, 0.92, 0.86], 0);
    mb.addBox(0, 9.45, cz + 0.77, 0.09, 0.36, 0.04, [0.15, 0.15, 0.16], 0);
    mb.addBox(0.16, 9.45, cz + 0.774, 0.30, 0.07, 0.04, [0.15, 0.15, 0.16], 0);
    // Tower cornice
    mb.addBox(0, 11.9, cz - 0.9, 3.75, 0.30, 3.55, stoneTrim, 0);
    // Spire (12.05 m to 14.15 m) + finial cross/needle (to 14.8 m)
    mb.addPyramid(0, cz - 0.9, 12.05, 14.15, 3.15, 2.95, copperRoof, 0);
    mb.addBox(0, 14.48, cz - 0.9, 0.09, 0.75, 0.09, [0.76, 0.64, 0.32], 9);
    mb.addBox(0, 14.58, cz - 0.9, 0.42, 0.09, 0.082, [0.76, 0.64, 0.32], 9);

    // Flanking Urban Avenue Buildings (strong receding vertical & horizontal lines)
    var streetZs = [-2.5, -7.5, -12.5];
    for (var s = 0; s < streetZs.length; s++) {
      var sz = streetZs[s];
      var hL = s === 1 ? 9.4 : 8.2;
      var hR = s === 1 ? 8.8 : 9.6;
      // Left facade at x = -6.6 (wall face at x = -6.0)
      mb.addBox(-8.5, hL * 0.5, sz, 5.0, hL, 4.7, s % 2 === 0 ? brickLeft : stoneWarm, 1, 0.6);
      mb.addBox(-5.95, hL + 0.12, sz, 0.35, 0.28, 4.9, stoneTrim, 0);
      mb.addBox(-5.96, 3.6, sz, 0.18, 0.20, 4.8, stoneTrim, 0);
      // Left windows facing street (+X)
      for (var wy = 2.0; wy < hL - 1.0; wy += 2.6) {
        mb.addBox(-5.96, wy, sz - 1.1, 0.14, 1.55, 1.05, [0.20, 0.25, 0.32], 2);
        mb.addBox(-5.96, wy, sz + 1.1, 0.14, 1.55, 1.05, [0.20, 0.25, 0.32], 2);
      }

      // Right facade at x = +6.6 (wall face at x = +6.0)
      mb.addBox(8.5, hR * 0.5, sz, 5.0, hR, 4.7, s % 2 === 0 ? stuccoR : [0.70, 0.64, 0.57], 1, 0.6);
      mb.addBox(5.95, hR + 0.12, sz, 0.35, 0.28, 4.9, stoneTrim, 0);
      mb.addBox(5.96, 3.6, sz, 0.18, 0.20, 4.8, stoneTrim, 0);
      for (var wy2 = 2.0; wy2 < hR - 1.0; wy2 += 2.6) {
        mb.addBox(5.96, wy2, sz - 1.1, 0.14, 1.55, 1.05, [0.20, 0.25, 0.32], 2);
        mb.addBox(5.96, wy2, sz + 1.1, 0.14, 1.55, 1.05, [0.20, 0.25, 0.32], 2);
      }
    }

    // Classic vertical streetlamps & bollards along the sidewalks
    var lampZs = [-3.0, -8.5, -14.0];
    for (var l = 0; l < lampZs.length; l++) {
      var lz = lampZs[l];
      for (var side = -1; side <= 1; side += 2) {
        var lx = side * 5.25;
        mb.addCylinder(lx, lz, 0.16, 0.55, 0.14, 0.10, 10, lampIron, 9);
        mb.addCylinder(lx, lz, 0.55, 3.65, 0.055, 0.04, 10, lampIron, 9);
        mb.addBox(lx, 3.88, lz, 0.30, 0.42, 0.30, [0.95, 0.92, 0.82], 0);
        mb.addPyramid(lx, lz, 4.09, 4.30, 0.36, 0.36, slateRoof, 0);
      }
    }

    var built = mb.build();
    return {
      id: 'cathedral',
      name: 'Cathedral Street',
      description: 'Architectural vertical control: test Front Rise vs. Tripod Pitch Up + Rear Tilt to keep tall stonework verticals perfectly parallel.',
      camera: {
        position: [0.0, 1.65, 3.6],
        basePitchOffset: 0.0,
        baseYawOffset: 0.0,
        focusDistanceM: 22.1,
        fStop: 5.6
      },
      scheimpflugBandWidth: 0.45,
      lighting: {
        isIndoor: false,
        skyZenith: [0.24, 0.46, 0.76],
        skyHorizon: [0.76, 0.85, 0.93],
        skyGround: [0.42, 0.41, 0.39],
        sunDir: [0.55, 0.72, 0.42],
        sunColor: [1.0, 0.96, 0.88],
        ambSky: [0.68, 0.78, 0.92],
        ambGround: [0.42, 0.39, 0.35],
        fogColor: [0.76, 0.83, 0.90],
        fogDensity: 0.009
      },
      vertices: built.vertices,
      vertexCount: built.vertexCount,
      presets: [
        {
          label: 'Neutral (Spire Clipped)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        },
        {
          label: 'Pitch Up (Keystoned)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 16, baseYaw: 0 }
        },
        {
          label: 'Front Rise (Verticals True)',
          values: { frontRise: 44, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        },
        {
          label: 'Pitch + Rear Tilt (Corrected)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 16, rearSwing: 0, basePitch: 16, baseYaw: 0 }
        },
        {
          label: 'Rear Fall (Back Lowered)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: -44, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        },
        {
          label: 'Over-Rise Vignette',
          values: { frontRise: 55, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: -16, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        }
      ]
    };
  }

  // =========================================================================
  // SCENE 2: GALLERY & MIRROR (Live Camera Reflection, Shift Parallax & Swing)
  // =========================================================================
  function buildGalleryScene() {
    var mb = new MeshBuilder();
    var wallCream = [0.90, 0.89, 0.86];
    var wallSide  = [0.86, 0.85, 0.82];
    var ceiling   = [0.80, 0.80, 0.78];
    var trimWood  = [0.42, 0.36, 0.30];
    var frameDark = [0.16, 0.16, 0.17];
    var brass     = [0.68, 0.56, 0.32];
    var pillarCol = [0.83, 0.82, 0.79];

    // Checkered marble floor: x in [-3.4, 3.4], z in [-1.85, 6.6]
    mb.addQuad([-3.4, 0, 6.6], [3.4, 0, 6.6], [3.4, 0, -1.85], [-3.4, 0, -1.85], [1, 1, 1], 4, 6.8, 8.45);

    // Tall 4.0 m museum atrium ceiling
    mb.addQuad([-3.4, 4.0, -1.85], [3.4, 4.0, -1.85], [3.4, 4.0, 6.6], [-3.4, 4.0, 6.6], ceiling, 0);
    // Ceiling skylight beams
    for (var bz = -1.2; bz <= 5.6; bz += 1.35) {
      mb.addBox(0, 3.88, bz, 6.8, 0.24, 0.18, [0.74, 0.73, 0.71], 0);
    }

    // End wall (facing +Z) at z = -1.73 m
    mb.addQuad([-3.4, 0, -1.73], [3.4, 0, -1.73], [3.4, 4.0, -1.73], [-3.4, 4.0, -1.73], wallCream, 0);
    // Side walls
    mb.addQuad([-3.4, 0, 6.6], [-3.4, 0, -1.73], [-3.4, 4.0, -1.73], [-3.4, 4.0, 6.6], wallSide, 0);
    mb.addQuad([3.4, 0, -1.73], [3.4, 0, 6.6], [3.4, 4.0, 6.6], [3.4, 4.0, -1.73], wallSide, 0);

    // Baseboards
    mb.addBox(0, 0.08, -1.69, 6.8, 0.16, 0.08, trimWood, 0);
    mb.addBox(-3.36, 0.08, 2.475, 0.08, 0.16, 8.25, trimWood, 0);
    mb.addBox( 3.36, 0.08, 2.475, 0.08, 0.16, 8.25, trimWood, 0);

    // FRAMED GALLERY MIRROR centered at x = 0, y = 1.41, glass at z = -1.65 m (dL = 1.65 m)
    // Intimate museum mirror (0.48 m x 0.54 m) flanked closely by two real paintings for direct comparison:
    // Glass bounds: x in [-0.24, +0.24], y in [1.14, 1.68]
    mb.addBox(0, 1.41, -1.705, 0.56, 0.62, 0.05, brass, 9);
    mb.addBox(0, 1.41, -1.685, 0.51, 0.57, 0.04, frameDark, 0);
    // Physical ray-traced reflective mirror glass surface (matId 5)
    mb.addQuad([-0.24, 1.14, -1.65], [0.24, 1.14, -1.65], [0.24, 1.68, -1.65], [-0.24, 1.68, -1.65], [1, 1, 1], 5);

    // Flanking Gallery Framed Paintings right beside the mirror (x = -0.62 and x = +0.62)
    // Compare directly: paintings sit flat on z = -1.67 (zero parallax vs. frame),
    // while the mirror reveals a virtual 3D room behind the wall (strong parallax under Front Shift/Rise!)
    var endPrintXs = [-0.62, 0.62];
    for (var ep = 0; ep < endPrintXs.length; ep++) {
      var ex = endPrintXs[ep];
      mb.addBox(ex, 1.41, -1.70, 0.44, 0.56, 0.04, frameDark, 0);
      mb.addQuad([ex - 0.19, 1.16, -1.672], [ex + 0.19, 1.16, -1.672], [ex + 0.19, 1.66, -1.672], [ex - 0.19, 1.66, -1.672], [ep * 0.4 + 0.2, 0.5, 0.5], 7);
    }

    // Minimalist Gallery Console Table beneath the mirror (centered at x = 0)
    mb.addBox(0, 0.82, -1.48, 0.96, 0.045, 0.30, trimWood, 0);
    mb.addBox(-0.42, 0.40, -1.48, 0.04, 0.80, 0.24, frameDark, 0);
    mb.addBox( 0.42, 0.40, -1.48, 0.04, 0.80, 0.24, frameDark, 0);

    // Receding Side Wall Framed Photographs
    var sideZs = [0.2, -0.95];
    for (var szIdx = 0; szIdx < sideZs.length; szIdx++) {
      var wz = sideZs[szIdx];
      mb.addBox(-3.36, 1.45, wz, 0.06, 0.98, 0.80, frameDark, 0);
      mb.addQuad([-3.32, 1.00, wz + 0.36], [-3.32, 1.00, wz - 0.36], [-3.32, 1.90, wz - 0.36], [-3.32, 1.90, wz + 0.36], [szIdx * 0.3, 0.5, 0.5], 7);
      mb.addBox(3.36, 1.45, wz, 0.06, 0.98, 0.80, frameDark, 0);
      mb.addQuad([3.32, 1.00, wz - 0.36], [3.32, 1.00, wz + 0.36], [3.32, 1.90, wz + 0.36], [3.32, 1.90, wz - 0.36], [szIdx * 0.3 + 0.5, 0.5, 0.5], 7);
    }

    // Architectural square pilasters along both sides
    var colZs = [-0.4, -1.4];
    for (var ci = 0; ci < colZs.length; ci++) {
      mb.addBox(-2.95, 2.0, colZs[ci], 0.26, 4.0, 0.26, pillarCol, 0);
      mb.addBox( 2.95, 2.0, colZs[ci], 0.26, 4.0, 0.26, pillarCol, 0);
    }

    var built = mb.build();
    return {
      id: 'gallery',
      name: 'Gallery & Mirror',
      description: 'Mirror vs. Painting parallax: framed paintings sit flat on the wall (zero internal shift), while the mirror acts as a window into a 3D room behind the wall\u2014moving the lens (Front Shift / Rise) sweeps the reflected room, floor lamp, and ceiling orb dramatically across the mirror, whereas moving the film back (Rear Shift / Rise) keeps the reflection locked.',
      camera: {
        position: [0.0, 1.41, 0.0],
        basePitchOffset: 0.0,
        baseYawOffset: 0.0,
        focusDistanceM: 1.65,
        fStop: 16.0
      },
      showTripodSlide: true,
      scheimpflugBandWidth: 0.14,
      lighting: {
        isIndoor: true,
        skyZenith: [0.85, 0.86, 0.88],
        skyHorizon: [0.82, 0.82, 0.80],
        skyGround: [0.35, 0.35, 0.36],
        sunDir: [0.25, 0.90, 0.36],
        sunColor: [0.98, 0.97, 0.94],
        ambSky: [0.84, 0.85, 0.86],
        ambGround: [0.46, 0.45, 0.44],
        fogColor: [0.84, 0.84, 0.82],
        fogDensity: 0.0
      },
      vertices: built.vertices,
      vertexCount: built.vertexCount,
      presets: [
        {
          label: 'Centered (Camera in Mirror)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0, tripodX: 0 }
        },
        {
          label: 'Front Shift Left (Lamp Enters)',
          values: { frontRise: 0, frontShift: -27, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0, tripodX: 0 }
        },
        {
          label: 'Front Shift Right (Lamp Exits)',
          values: { frontRise: 0, frontShift: 27, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0, tripodX: 0 }
        },
        {
          label: 'Rear Shift (Reflection Locked)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 30, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0, tripodX: 0 }
        },
        {
          label: 'Front Fall (Pendant Enters)',
          values: { frontRise: -18, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0, tripodX: 0 }
        },
        {
          label: 'Offset Tripod + Shift (No Camera)',
          values: { frontRise: 0, frontShift: 36, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0, tripodX: -0.36 }
        },
        {
          label: 'Offset + Pan (Keystoned)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 12.5, tripodX: -0.36 }
        },
        {
          label: 'Offset + Pan + Rear Swing',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: -12.5, basePitch: 0, baseYaw: 12.5, tripodX: -0.36 }
        }
      ]
    };
  }

  // =========================================================================
  // SCENE 3: TABLETOP STUDIO STILL LIFE (Front Fall, Looming, Parallax, Scheimpflug)
  // =========================================================================
  function buildTabletopScene() {
    var mb = new MeshBuilder();
    var studioWall = [0.84, 0.84, 0.82];
    var tableEdge  = [0.46, 0.34, 0.24];
    var matBase    = [0.89, 0.88, 0.85];
    var cobalt     = [0.17, 0.34, 0.58];
    var terracotta = [0.74, 0.38, 0.26];
    var brass      = [0.76, 0.62, 0.30];
    var matteBlack = [0.19, 0.20, 0.22];
    var warmIvory  = [0.92, 0.90, 0.85];
    var sage       = [0.36, 0.50, 0.42];

    // Studio tabletop surface (y = 0) with precision measurement grid (matId 6)
    mb.addQuad([-0.95, 0.0, -0.45], [0.95, 0.0, -0.45], [0.95, 0.0, -2.05], [-0.95, 0.0, -2.05], matBase, 6, 1.9, 1.6);
    // Wooden table apron cleanly recessed 6 mm below the tabletop surface to prevent z-fighting
    mb.addBox(0, -0.046, -1.25, 1.92, 0.08, 1.62, tableEdge, 0);
    // Seamless studio cyclorama backdrop wall behind table
    mb.addQuad([-2.6, -0.6, -2.25], [2.6, -0.6, -2.25], [2.6, 2.4, -2.25], [-2.6, 2.4, -2.25], studioWall, 0);
    // Subtle cove ramp at rear of tabletop
    mb.addQuad([-2.2, 0.0, -2.05], [2.2, 0.0, -2.05], [2.2, 0.26, -2.25], [-2.2, 0.26, -2.25], studioWall, 0);

    // --- NEAR FOREGROUND (z = -0.76 m): Strong close-range parallax & looming! ---
    // Tall slender cobalt ceramic apothecary bottle (clear vertical silhouette)
    mb.addCylinder(-0.19, -0.76, 0.0, 0.175, 0.042, 0.042, 24, cobalt, 9);
    mb.addCylinder(-0.19, -0.76, 0.175, 0.205, 0.042, 0.018, 24, cobalt, 9);
    mb.addCylinder(-0.19, -0.76, 0.205, 0.248, 0.018, 0.019, 20, cobalt, 9);
    mb.addCylinder(-0.19, -0.76, 0.248, 0.262, 0.022, 0.022, 20, [0.64, 0.48, 0.34], 0); // Cork stopper

    // Precision brushed brass cube right next to foreground bottle
    mb.addBox(-0.06, 0.042, -0.72, 0.084, 0.084, 0.084, brass, 9);

    // --- MIDGROUND (z = -1.10 m) ---
    // Tall terracotta architectural cylinder vase (height 0.29 m)
    mb.addCylinder(0.18, -1.10, 0.0, 0.29, 0.056, 0.056, 28, terracotta, 9);
    mb.addCylinder(0.18, -1.10, 0.285, 0.295, 0.059, 0.059, 28, [0.64, 0.31, 0.21], 9);

    // Anodized dark large-format film / lens canister stack
    mb.addCylinder(0.01, -1.04, 0.0, 0.115, 0.046, 0.046, 24, matteBlack, 9);
    mb.addCylinder(0.01, -1.04, 0.115, 0.128, 0.049, 0.049, 24, brass, 9);

    // Sage architectural vertical block on left midground
    mb.addBox(-0.30, 0.11, -1.16, 0.10, 0.22, 0.10, sage, 0);

    // --- BACKGROUND (z = -1.52 m) ---
    // Upright Precision Studio Calibration Checkerboard & Color Swatch Card
    mb.addBox(0.0, 0.165, -1.53, 0.36, 0.29, 0.016, matteBlack, 0);
    mb.addQuad([-0.165, 0.032, -1.52], [0.165, 0.032, -1.52], [0.165, 0.298, -1.52], [-0.165, 0.298, -1.52], [1, 1, 1], 8);
    // Easel feet
    mb.addBox(-0.12, 0.012, -1.52, 0.03, 0.024, 0.08, matteBlack, 0);
    mb.addBox( 0.12, 0.012, -1.52, 0.03, 0.024, 0.08, matteBlack, 0);

    // Flanking vertical white & charcoal studio columns (exact verticality checks!)
    mb.addBox(-0.36, 0.175, -1.56, 0.11, 0.35, 0.11, warmIvory, 0);
    mb.addBox( 0.36, 0.175, -1.56, 0.11, 0.35, 0.11, matteBlack, 9);

    var built = mb.build();
    return {
      id: 'tabletop',
      name: 'Tabletop Studio',
      description: 'Front Fall, Rear Tilt Looming, close-range Front vs. Rear Shift parallax, and Scheimpflug plane across staggered studio objects.',
      camera: {
        position: [0.0, 0.28, 0.0],
        basePitchOffset: 0.0,
        baseYawOffset: 0.0,
        focusDistanceM: 1.15,
        fStop: 22.0
      },
      scheimpflugBandWidth: 0.045,
      lighting: {
        isIndoor: true,
        skyZenith: [0.84, 0.84, 0.83],
        skyHorizon: [0.82, 0.82, 0.80],
        skyGround: [0.68, 0.67, 0.65],
        sunDir: [-0.52, 0.78, 0.35],
        sunColor: [1.0, 0.98, 0.95],
        ambSky: [0.82, 0.84, 0.88],
        ambGround: [0.54, 0.52, 0.49],
        fogColor: [0.84, 0.84, 0.82],
        fogDensity: 0.0
      },
      vertices: built.vertices,
      vertexCount: built.vertexCount,
      presets: [
        {
          label: 'Neutral (Level)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        },
        {
          label: 'Pitched Down (Tapering)',
          values: { frontRise: 0, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: -10, baseYaw: 0 }
        },
        {
          label: 'Front Fall (True Verticals)',
          values: { frontRise: -20, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        },
        {
          label: 'Rear Tilt Looming',
          values: { frontRise: -16, frontShift: 0, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: -16, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        },
        {
          label: 'Front Tilt (Scheimpflug Plane)',
          values: { frontRise: -16, frontShift: 0, frontTilt: 21, frontSwing: 0, rearRise: 0, rearShift: 0, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 },
          enableFocusPlane: true
        },
        {
          label: 'Parallel Shift (45 mm Parallax)',
          values: { frontRise: -18, frontShift: 45, frontTilt: 0, frontSwing: 0, rearRise: 0, rearShift: 45, rearTilt: 0, rearSwing: 0, basePitch: 0, baseYaw: 0 }
        }
      ]
    };
  }

  function createScenes() {
    return {
      cathedral: buildCathedralScene(),
      gallery: buildGalleryScene(),
      tabletop: buildTabletopScene()
    };
  }

  global.ViewCameraScenes = {
    createAll: createScenes
  };
})(window);
