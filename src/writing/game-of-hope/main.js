const HIGHLIGHT_COLOR = "#ff6262";
const PRIMARY_COLOR = "#558dff";
const CANVAS_SIZE = 200;
const PADDING = 10;
const GRID_CELLS = 5;
const CELL_SIZE = CANVAS_SIZE / GRID_CELLS;

function fitArea(areaWidth, areaHeight, canvasWidth, canvasHeight) {
  const widthRatio = canvasWidth / areaWidth;
  const heightRatio = canvasHeight / areaHeight;
  return Math.min(widthRatio, heightRatio);
}

// const state = {
//   reviewDone: false,
//   puzzlesDone: false,
// };

// function updateVisibility() {
//   const allElements = document.body.children;
//   for (let i = 0; i < allElements.length; i++) {
//     allElements[i].style.display = "";
//   }

//   if (!state.reviewDone) {
//     const review = document.getElementById("review");
//     allElementsAfterReview = Array.from(review.parentElement.children).slice(
//       Array.from(review.parentElement.children).indexOf(review) + 1
//     );
//     for (let i = 0; i < allElementsAfterReview.length; i++) {
//       allElementsAfterReview[i].style.display = "none";
//     }
//   }

//   // if (!state.puzzleDone) {
//   //   const puzzle = document.getElementById("puzzle");
//   //   allElementsAfterReview.forEach((el, i) => {
//   //     el.style.display = "none";
//   //   });
//   // }
// }

// initReview();
// initPuzzle();
// updateVisibility();
