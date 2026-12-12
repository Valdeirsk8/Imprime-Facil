// API pública da feature (somente domínio e aplicação — sem adaptadores de plataforma).
export { planSheetLayout } from './application/PlanSheetLayout.js';
export { planLayout } from './domain/LayoutPlanner.js';
export { PAPERS, DEFAULT_PAPER_ID, Orientation, findPaper } from './domain/Paper.js';
export * as CopySize from './domain/CopySize.js';
export { assignImages } from './domain/ImageAssignment.js';
