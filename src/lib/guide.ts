export const ASK_THRESHOLD = 0.45;
export const GUIDE_DOC = "dietary-guidelines-2021";

// Attribution and original URL from the document header.
export const GUIDE_SOURCE = {
  title: "보건복지부·농림축산식품부·식품의약품안전처, 한국인을 위한 식생활지침(2021), 공공누리 제1유형",
  url: "https://www.mafra.go.kr/bbs/mafra/68/326885/artclView.do",
};

export type AskResult = {
  answer: string;
  answered: boolean;
  threshold: number;
  chunkSize: number;
  chunkOverlap: number;
  chunks: {
    n: number;
    chunkIndex: number;
    score: number;
    content: string;
    overlapBefore: number;
    overlapAfter: number;
  }[];
  source: { title: string; url: string };
};
