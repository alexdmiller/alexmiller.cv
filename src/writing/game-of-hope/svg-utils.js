GRID_LINE_COLOR = "#aaa";

function createLine(x1, y1, x2, y2, thickness = 1, color = "black") {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("x1", x1);
  line.setAttribute("y1", y1);
  line.setAttribute("x2", x2);
  line.setAttribute("y2", y2);
  line.setAttribute("stroke", color);
  line.setAttribute("stroke-width", thickness);
  line.setAttribute("stroke-linecap", "round");
  return line;
}

function createSvgCanvas(width, height, padding) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute(
    "viewBox",
    `${-padding} ${-padding} ${width + padding * 2} ${height + padding * 2}`
  );
  svg.setAttribute("width", "100%");
  return svg;
}

function createSvgGrid(rows, cols, size, lineWidth = 2) {
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");

  for (let i = 0; i < rows + 1; i++) {
    const line = createLine(
      0,
      i * size,
      cols * size,
      i * size,
      lineWidth,
      GRID_LINE_COLOR
    );

    line.style.transition = "all 0.5s cubic-bezier(0.76, 0, 0.24, 1)";
    line.style.transform = "scale(0, 1)";
    line.style.transitionDelay = `${i * 0.01}s`;

    setTimeout(() => {
      line.style.transform = "scale(1, 1)";
    }, 10);

    group.appendChild(line);
  }

  for (let i = 0; i < cols + 1; i++) {
    const line = createLine(
      i * size,
      0,
      i * size,
      rows * size,
      lineWidth,
      GRID_LINE_COLOR
    );

    line.style.transition = "all 0.5s cubic-bezier(0.76, 0, 0.24, 1)";
    line.style.transform = "scale(1, 0)";
    line.style.transitionDelay = `${0.1 + i * 0.01}s`;

    setTimeout(() => {
      line.style.transform = "scale(1, 1)";
    }, 10);

    group.appendChild(line);
  }
  return group;
}

function createCell(x, y, size, color = "black", shape = "circle") {
  if (shape === "circle") {
    const cell = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    cell.setAttribute("cx", x * size + size/2);
    cell.setAttribute("cy", y * size + size/2);
    cell.setAttribute("r", size/2)
    cell.setAttribute("fill", color);
    cell.setAttribute("stroke", "none");
  
    cell.style.transition = "all 0.5s cubic-bezier(0.76, 0, 0.24, 1)";
    cell.style.opacity = "0";
    cell.style.transitionDelay = `${y * 0.1}s`;
  
    setTimeout(() => {
      cell.style.opacity = 1;
    }, 10);
  
    return cell;
  } else {
    const cell = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    cell.setAttribute("x", x * size);
    cell.setAttribute("y", y * size);
    cell.setAttribute("width", size)
    cell.setAttribute("height", size)

    cell.setAttribute("fill", color);
    cell.setAttribute("stroke", "none");
  
    cell.style.transition = "all 0.5s cubic-bezier(0.76, 0, 0.24, 1)";
    cell.style.opacity = "0";
    cell.style.transitionDelay = `${y * 0.1}s`;
  
    setTimeout(() => {
      cell.style.opacity = 1;
    }, 10);
  
    return cell;
  }

}

function createArrow(x1, y1, x2, y2, color = "black", offset = 0) {
  const size = 10;
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");

  const arrow = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "polygon"
  );

  const angle = Math.atan2(y2 - y1, x2 - x1);
  const x3 = x2 - size * Math.cos(angle - Math.PI / 6);
  const y3 = y2 - size * Math.sin(angle - Math.PI / 6);
  const x4 = x2 - size * Math.cos(angle + Math.PI / 6);
  const y4 = y2 - size * Math.sin(angle + Math.PI / 6);

  arrow.setAttribute("points", `${x2},${y2} ${x3},${y3} ${x4},${y4}`);
  arrow.setAttribute("fill", color);

  const length = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2) - 5;
  const line = createLine(
    x1 + Math.cos(angle) * offset,
    y1 + Math.sin(angle) * offset,
    x1 + Math.cos(angle) * length,
    y1 + Math.sin(angle) * length
  );
  line.setAttribute("stroke", color);
  line.setAttribute("stroke-width", "2");
  line.setAttribute("stroke-linecap", "round");

  g.appendChild(line);
  g.appendChild(arrow);
  return g;
}

function createGameBoard(
  rows,
  cols,
  size,
  lineWidth = 2,
  interactive = false,
  onCellChanged = null,
  shape = "circle"
) {
  const gameBoard = document.createElementNS("http://www.w3.org/2000/svg", "g");
  gameBoard.classList.add("game-board");

  const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bgRect.setAttribute("x", 0);
  bgRect.setAttribute("y", 0);
  bgRect.setAttribute("width", rows * size);
  bgRect.setAttribute("height", cols * size);
  bgRect.setAttribute("fill", "white");
  bgRect.setAttribute("stroke", "none");

  gameBoard.appendChild(bgRect);

  const grid = createSvgGrid(rows, cols, size, lineWidth);
  gameBoard.append(grid);

  const cellGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  cellGroup.classList.add("cell-group");

  gameBoard.cells = [];

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const cell = createCell(i, j, size, "rgba(0,0,0,0)", shape);
      cellGroup.appendChild(cell);
      gameBoard.cells[i * cols + j] = cell;

      if (interactive) {
        cell.onmousedown = function (event) {
          event.preventDefault();
          cell.style.transitionDelay = `0s`;
          cell.style.transition = "all 0.1s";
          const on = cell.getAttribute("fill") === "black";
          cell.setAttribute("fill", on ? "rgba(0,0,0,0)" : "black");
          if (onCellChanged) {
            onCellChanged(gameBoard);
          }
        };
        // change mouse cursor
        cell.style.cursor = "pointer";
      }
    }
  }

  gameBoard.appendChild(cellGroup);

  gameBoard.setCell = function (x, y, on) {
    const cell = gameBoard.cells[x * cols + y];
    cell.setAttribute("fill", on ? "black" : "rgba(0,0,0,0)");
  };

  gameBoard.setState = function (grid, on) {
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const cell = gameBoard.cells[j * cols + i];
        cell.setAttribute("fill", grid[i * cols + j] ? "black" : "rgba(0,0,0,0)");
        cell.style.transition = "";
      }
    }
  };

  gameBoard.getCell = function (x, y) {
    const cell = gameBoard.cells[x * cols + y];
    return cell.getAttribute("fill") === "black";
  };

  gameBoard.getState = function () {
    const state = [];
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        state.push(gameBoard.getCell(j, i));
      }
    }
    return state;
  };

  gameBoard.interactionOff = function () {
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const cell = gameBoard.cells[i * cols + j];
        cell.onmousedown = null;
        cell.style.cursor = "default";
      }
    }
  };

  gameBoard.highlightCell = function (x, y, thickness = 2) {
    const cell = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    cell.setAttribute("x", x * size);
    cell.setAttribute("y", y * size);
    cell.setAttribute("width", size);
    cell.setAttribute("height", size);
    cell.setAttribute("stroke", HIGHLIGHT_COLOR);
    cell.setAttribute("stroke-width", thickness);
    cell.setAttribute("fill", "none");

    cell.style.transition = "all 0.5s cubic-bezier(0.76, 0, 0.24, 1)";
    cell.style.opacity = "0";
    cell.style.transitionDelay = `${y * 0.05}s`;

    setTimeout(() => {
      cell.style.opacity = 1;
    }, 10);

    grid.appendChild(cell);
  };

  gameBoard.clearHighlight = function () {
    const cells = grid.getElementsByTagName("rect");
    for (let i = 0; i < cells.length; i++) {
      cells[i].style.transition = "all 0.2s cubic-bezier(0.76, 0, 0.24, 1)";
      cells[i].style.opacity = 0;
    }
  };

  return gameBoard;
}

function createRuleViz(preRule, turnsOn, label1, label2) {
  const ruleGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  ruleGroup.classList.add("rule-group");
  ruleGroup.style.transition = "all 0.5s";

  const newBoard = createGameBoard(3, 3, 20, 1);
  newBoard.style.transform = `translate3d(0, 0, 0)`;

  preRule.forEach(([x, y]) => {
    newBoard.setCell(x, y, true);
  });
  newBoard.highlightCell(1, 1);
  ruleGroup.appendChild(newBoard);

  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text.setAttribute("x", 30);
  text.setAttribute("y", 75);
  text.setAttribute("font-size", 7);
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("fill", "black");
  text.innerHTML = label1;

  ruleGroup.appendChild(text);

  const arrow = createArrow(75, 30, 110, 30, "black", 10);
  ruleGroup.appendChild(arrow);

  const newBoard2 = createGameBoard(1, 1, 20, 1);
  newBoard2.style.transform = `translate3d(130px, 20px, 0)`;
  if (turnsOn) {
    newBoard2.setCell(0, 0, true);
  }
  ruleGroup.appendChild(newBoard2);

  const text2 = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text2.setAttribute("x", 140);
  text2.setAttribute("y", 55);
  text2.setAttribute("font-size", 7);
  text2.setAttribute("text-anchor", "middle");
  text2.setAttribute("fill", "black");
  text2.innerHTML = label2;
  ruleGroup.appendChild(text2);

  return ruleGroup;
}

function createPuzzle(preRule, onComplete) {
  const ruleGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  ruleGroup.classList.add("rule-group");
  ruleGroup.style.transition = "all 0.5s";

  const newBoard = createGameBoard(3, 3, 20, 1);
  newBoard.style.transform = `translate3d(0, 0, 0)`;

  preRule.forEach(([x, y]) => {
    newBoard.setCell(x, y, true);
  });
  ruleGroup.appendChild(newBoard);

  const arrow = createArrow(60, 30, 95, 30, "black", 10);
  ruleGroup.appendChild(arrow);

  const text2 = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text2.setAttribute("x", 130);
  text2.setAttribute("y", 80);
  text2.setAttribute("font-size", 7);
  text2.setAttribute("text-anchor", "middle");
  text2.setAttribute("fill", "black");
  text2.innerHTML = "Click to toggle cells";
  ruleGroup.appendChild(text2);

  const state = newBoard.getState();
  const nextState = computeNextState(state, 3, 3);

  function onCellChanged(board) {
    console.log("onCellChanged");

    let matches = true;

    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        console.log(i, j, nextState[i * 3 + j], newBoard2.getCell(j, i));
        if (nextState[i * 3 + j] !== newBoard2.getCell(j, i)) {
          matches = false;
        }
      }
    }

    if (matches) {
      text2.innerHTML = "Correct!";
      board.interactionOff();
      onComplete();
    }
  }

  const newBoard2 = createGameBoard(3, 3, 20, 1, true, onCellChanged);
  newBoard2.style.transform = `translate3d(100px, 0, 0)`;
  preRule.forEach(([x, y]) => {
    newBoard2.setCell(x, y, true);
  });

  ruleGroup.appendChild(newBoard2);

  return ruleGroup;
}
