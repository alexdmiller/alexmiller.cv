const vsSource = `
  attribute vec4 aVertexPosition;
  void main(void) {
      gl_Position = aVertexPosition;
  }
  `;

const fsSource = `
  precision mediump float;
  uniform vec4 uFragmentColor;
  uniform vec2 uResolution;
  uniform sampler2D uSampler;

  void main(void) {
    vec2 position = (gl_FragCoord.xy / uResolution.xy);
    vec2 pixel = 1. / uResolution;
    vec4 me = texture2D(uSampler, position);

    float neighbors = 0.;
    for (int i = -1; i <= 1; i++) {
      for (int j = -1; j <= 1; j++) {
        if (i == 0 && j == 0) {
          continue;
        }
        vec2 neighbor = position + vec2(i, j) * pixel;
        if (neighbor.x >= 0. && neighbor.x <= 1. && neighbor.y >= 0. && neighbor.y <= 1.) {
          neighbors += texture2D(uSampler, neighbor).r;
        }
      }
    }

    if (me.r > 0.5) {
      if (neighbors < 2.0 || neighbors > 3.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      } else {
        gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
      }
    } else {
      if (neighbors == 3.0) {
        gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
      } else {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      }
    }
  }
  `;

const resizeFragmentSource = `
  precision mediump float;
  
  uniform vec2 inputSize;
  uniform vec2 outputSize;
  uniform sampler2D inputTexture;
  uniform float zoom;
  uniform vec2 shift;
  uniform vec2 pixelShift;
  
  void main(void) {
    vec2 position = (gl_FragCoord.xy - outputSize.xy / 2. + (inputSize.xy / 2. + pixelShift) * zoom + shift) / inputSize.xy / zoom;

    if (position.x < 0. || position.x > 1. || position.y < 0. || position.y > 1.) {
      gl_FragColor = vec4(1.0, 1.0, 1.0, 0.0);
      return;
    }
    vec4 sample = texture2D(inputTexture, position);

    gl_FragColor = vec4(1.0 - sample.rgb, 1.0);
    if (gl_FragColor.r > 0.5) {
      gl_FragColor.a = 0.;
    }
  }
  `;

function createTexture(gl, width, height) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  // define size and format of level 0
  const level = 0;
  const internalFormat = gl.RGBA;
  const border = 0;
  const format = gl.RGBA;
  const type = gl.UNSIGNED_BYTE;
  const data = null;
  gl.texImage2D(
    gl.TEXTURE_2D,
    level,
    internalFormat,
    width,
    height,
    border,
    format,
    type,
    data
  );

  // set the filtering so we don't need mips
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Create and bind the framebuffer
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);

  // attach the texture as the first color attachment
  const attachmentPoint = gl.COLOR_ATTACHMENT0;
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    attachmentPoint,
    gl.TEXTURE_2D,
    texture,
    level
  );

  gl.bindTexture(gl.TEXTURE_2D, null);

  return { texture: texture, fbo: fb };
}

function setPattern(
  gl,
  renderTarget,
  width,
  height,
  pattern,
  patternWidth,
  patternHeight
) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < patternHeight; y++) {
    for (let x = 0; x < patternWidth; x++) {
      const cellX = x + Math.floor((width - patternWidth) / 2);
      const cellY =
        patternHeight - y + Math.floor((height - patternHeight) / 2);
      const dataIndex = (cellY * height + cellX) * 4;
      const patternIndex = y * patternWidth + x;
      data[dataIndex] = pattern[patternIndex] ? 255 : 0;
      data[dataIndex + 1] = pattern[patternIndex] ? 255 : 0;
      data[dataIndex + 2] = pattern[patternIndex] ? 255 : 0;
      data[dataIndex + 3] = 255;
    }
  }

  gl.bindTexture(gl.TEXTURE_2D, renderTarget.texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    data
  );
  gl.bindTexture(gl.TEXTURE_2D, null);
}

// Function to compile a shader
function compileShader(gl, source, type) {
  var shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.log(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createWebGLGame(
  canvas,
  canvasWidth,
  canvasHeight,
  simWidth,
  simHeight
) {
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const previousTextureIndex = 0;
  const currentTextureIndex = 1;

  let shiftX = 0;
  let shiftY = 0;

  let pixelShiftX = 0;
  let pixelShiftY = 0;

  var gl = canvas.getContext("webgl", { premultipliedAlpha: false });

  var vertexShader = compileShader(gl, vsSource, gl.VERTEX_SHADER);
  var fragmentShader = compileShader(gl, fsSource, gl.FRAGMENT_SHADER);
  var resizeFragmentShader = compileShader(
    gl,
    resizeFragmentSource,
    gl.FRAGMENT_SHADER
  );
  var shaderProgram = gl.createProgram();
  gl.attachShader(shaderProgram, vertexShader);
  gl.attachShader(shaderProgram, fragmentShader);
  gl.linkProgram(shaderProgram);

  var resizeShader = gl.createProgram();
  gl.attachShader(resizeShader, vertexShader);
  gl.attachShader(resizeShader, resizeFragmentShader);
  gl.linkProgram(resizeShader);

  if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
    console.log(
      "Unable to initialize the shader program: " +
        gl.getProgramInfoLog(shaderProgram)
    );
  }

  let previousRenderTarget = createTexture(gl, simWidth, simHeight);
  let currentRenderTarget = createTexture(gl, simWidth, simHeight);

  var vertices = new Float32Array([-1, 1, 1, 1, 1, -1, -1, 1, 1, -1, -1, -1]);

  var vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  const itemSize = 2;
  const numItems = vertices.length / itemSize;

  var positionAttribLocation = gl.getAttribLocation(
    shaderProgram,
    "aVertexPosition"
  );
  gl.vertexAttribPointer(positionAttribLocation, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(positionAttribLocation);

  let zoom = 40;

  function draw() {
    gl.activeTexture(gl.TEXTURE0 + currentTextureIndex);
    gl.bindTexture(gl.TEXTURE_2D, currentRenderTarget.texture);

    gl.activeTexture(gl.TEXTURE0 + previousTextureIndex);
    gl.bindTexture(gl.TEXTURE_2D, previousRenderTarget.texture);

    const { texture } = currentRenderTarget;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(0, 0, canvas.width, canvas.height);

    gl.useProgram(resizeShader);

    gl.uniform2f(
      gl.getUniformLocation(resizeShader, "outputSize"),
      canvas.width,
      canvas.height
    );

    gl.uniform2f(
      gl.getUniformLocation(resizeShader, "inputSize"),
      simWidth,
      simHeight
    );

    gl.uniform1f(gl.getUniformLocation(resizeShader, "zoom"), zoom);

    gl.uniform2f(gl.getUniformLocation(resizeShader, "shift"), shiftX, shiftY);
    gl.uniform2f(
      gl.getUniformLocation(resizeShader, "pixelShift"),
      pixelShiftX,
      pixelShiftY
    );

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(
      gl.getUniformLocation(resizeShader, "inputTexture"),
      currentTextureIndex
    );

    gl.drawArrays(gl.TRIANGLES, 0, numItems);
  }

  function update() {
    // Swap textures
    const temp = previousRenderTarget;
    previousRenderTarget = currentRenderTarget;
    currentRenderTarget = temp;

    // Update
    const { fbo } = currentRenderTarget;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, simWidth, simHeight);

    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(shaderProgram);
    gl.uniform4f(
      gl.getUniformLocation(shaderProgram, "uFragmentColor"),
      1.0,
      0.0,
      0.0,
      1.0
    );

    gl.uniform2f(
      gl.getUniformLocation(shaderProgram, "uResolution"),
      simWidth,
      simHeight
    );

    gl.uniform1i(
      gl.getUniformLocation(shaderProgram, "uSampler"),
      previousTextureIndex
    );

    gl.drawArrays(gl.TRIANGLES, 0, numItems);

    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function loadPattern(
    gl,
    currentRenderTarget,
    simWidth,
    simHeight,
    serializedPattern
  ) {
    const split = serializedPattern.split("\n");
    const firstLine = split[0];
    const attributes = firstLine.split(", ");

    const patternWidth = parseInt(attributes[0].split("=")[1]);
    const patternHeight = parseInt(attributes[1].split("=")[1]);

    serializedPattern = split.slice(1).join("");

    const pattern = new Array(patternWidth * patternHeight);
    let writeX = 0;
    let writeY = 0;

    // loop over every character in the serialized pattern
    let i = 0;
    while (i < serializedPattern.length) {
      let count = 1;

      let intString = "";
      while (serializedPattern[i] >= "0" && serializedPattern[i] <= "9") {
        intString += serializedPattern[i];
        i++;
      }
      count = intString.length === 0 ? 1 : parseInt(intString);

      const char = serializedPattern[i];

      if (char === "b") {
        for (let j = 0; j < count; j++) {
          pattern[writeY * patternWidth + writeX] = false;
          writeX++;
        }
      } else if (char === "o") {
        for (let j = 0; j < count; j++) {
          pattern[writeY * patternWidth + writeX] = true;
          writeX++;
        }
      } else if (char === "$") {
        for (let j = 0; j < count; j++) {
          writeY++;
          writeX = 0;
        }
      }
      i++;
    }

    // let fullString = "";
    // for (let row = 0; row < patternHeight; row++) {
    //   for (let col = 0; col < patternWidth; col++) {
    //     fullString += pattern[row * patternWidth + col] ? "#" : " ";
    //   }
    //   fullString += "\n";
    // }
    // console.log(fullString);

    setPattern(
      gl,
      currentRenderTarget,
      simWidth,
      simHeight,
      pattern,
      patternWidth,
      patternHeight
    );
  }

  const game = {
    update,
    draw,
    width: canvasWidth,
    height: canvasHeight,
    setPattern: (pattern, patternWidth, patternHeight) => {
      setPattern(
        gl,
        currentRenderTarget,
        simWidth,
        simHeight,
        pattern,
        patternWidth,
        patternHeight
      );
      draw();
    },
    loadPattern: (serializedPattern) => {
      loadPattern(
        gl,
        currentRenderTarget,
        simWidth,
        simHeight,
        serializedPattern
      );
      draw();
    },
    shift: (_shiftX, _shiftY) => {
      shiftX = _shiftX;
      shiftY = _shiftY;
    },
    pixelShift: (_shiftX, _shiftY) => {
      pixelShiftX = _shiftX;
      pixelShiftY = _shiftY;
    },
    zoom: (_zoom) => {
      zoom = _zoom;
    },
  };
  return game;
}
