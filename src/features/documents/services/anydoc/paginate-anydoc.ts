import type { BlockNode } from "../../block.types";
import type { ExtractionPage } from "../../types";
import { blocksToPlainText } from "../litert-ocr/normalize-litert-ocr";

/* 
{
  pageNumber: 1,
  blocks,
  text: blocksToPlainText(blocks),
  status: "ok",
},
*/
export const paginateAnydoc = (blocks: BlockNode[]): ExtractionPage[] => {
  const extractionPages: ExtractionPage[] = [];

  let pageNumber = 1;
  let currentBlocks: BlockNode[] = [];
  let currentWordCount = 0;

  const maxWordsPerPage = 1000;

  for (const block of blocks) {
    const blockText = blocksToPlainText([block]);
    const blockWordCount = blockText.trim()
      ? blockText.trim().split(/\s+/).length
      : 0;

    if (
      currentBlocks.length > 0 &&
      currentWordCount + blockWordCount > maxWordsPerPage
    ) {
      extractionPages.push({
        blocks: currentBlocks,
        pageNumber,
        status: "ok",
        text: blocksToPlainText(currentBlocks),
      });

      currentBlocks = [];
      currentWordCount = 0;
      pageNumber++;
    }

    currentBlocks.push(block);
    currentWordCount += blockWordCount;
  }

  if (currentBlocks.length > 0) {
    extractionPages.push({
      blocks: currentBlocks,
      pageNumber,
      status: "ok",
      text: blocksToPlainText(currentBlocks),
    });
  }

  return extractionPages;
};
