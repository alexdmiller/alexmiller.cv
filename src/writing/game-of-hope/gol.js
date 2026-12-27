// compute next game of life state

function getNeighbors(grid, i, j, width, height) {
    const neighbors = [];
    for (let x = i - 1; x <= i + 1; x++) {
      for (let y = j - 1; y <= j + 1; y++) {
        if (x < 0 || x >= width || y < 0 || y >= height) {
          continue;
        }
        if (x === i && y === j) {
          continue;
        }
        neighbors.push(grid[y * height + x]);
      }
    }
    return neighbors;
  }
  
  function computeNextState(grid, width, height) {
    const newGrid = new Array(width * height);
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const neighbors = getNeighbors(grid, i, j, width, height);
        const aliveNeighbors = neighbors.filter((n) => n).length;
        const index = j * height + i;
        const cell = grid[index];
        if (cell) {
          if (aliveNeighbors < 2 || aliveNeighbors > 3) {
            newGrid[index] = false;
          } else {
            newGrid[index] = true;
          }
        } else {
          if (aliveNeighbors === 3) {
            newGrid[index] = true;
          } else {
            newGrid[index] = false;
          }
        }
      }
    }
  
    return newGrid;
  }
  