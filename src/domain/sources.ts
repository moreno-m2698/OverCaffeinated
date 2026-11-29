// The sources the About page cites (feature 004, decision D9 and PD12). Each entry has a citation
// for the text, the exact title, the publication, a stable link (PubMed, PubMed Central, DOI, or an
// official page), an optional DOI, and the date it was accessed (Principle III).
//
// The links and metadata come from docs/features/004-settings/research.md ("Sources for the About
// page") and docs/features/002-caffeine-model/research.md. Don't add a source here unless it was
// verified there.

import { FDA_SPILLING_THE_BEANS } from '@/domain/presets/builtin';

/** One source on the About page. */
export interface AboutSource {
  id: string;
  /** The short citation used in the page text, for example "Parsons & Neims, 1978". */
  citation: string;
  /** The exact title of the work or page. */
  title: string;
  /** The journal, organization, or site that published it. */
  publication: string;
  /** A stable link (https). */
  url: string;
  /** The DOI, without the "https://doi.org/" prefix, if the work has one. */
  doi?: string;
  /** ISO 8601 date the link was checked, for example '2026-11-27'. */
  accessed: string;
}

// The 2026-11-29 date is for the PubMed links verified in 004 research. The 2026-11-27 date is for
// the links verified in 002 research.
const PUBMED_ACCESSED = '2026-11-29';
const SOURCE_RESEARCH_ACCESSED = '2026-11-27';

export const SOURCES = {
  parsonsNeims1978: {
    id: 'parsons-neims-1978',
    citation: 'Parsons & Neims, 1978',
    title: 'Effect of smoking on caffeine clearance.',
    publication: 'Clinical Pharmacology and Therapeutics',
    url: 'https://pubmed.ncbi.nlm.nih.gov/657717/',
    doi: '10.1002/cpt197824140',
    accessed: PUBMED_ACCESSED,
  },
  abernethyTodd1985: {
    id: 'abernethy-todd-1985',
    citation: 'Abernethy & Todd, 1985',
    title:
      'Impairment of caffeine clearance by chronic use of low-dose oestrogen-containing oral contraceptives.',
    publication: 'European Journal of Clinical Pharmacology',
    url: 'https://pubmed.ncbi.nlm.nih.gov/4029248/',
    doi: '10.1007/BF00544361',
    accessed: PUBMED_ACCESSED,
  },
  culmMerdek2005: {
    id: 'culm-merdek-2005',
    citation: 'Culm-Merdek et al., 2005',
    title:
      'Fluvoxamine impairs single-dose caffeine clearance without altering caffeine pharmacodynamics.',
    publication: 'British Journal of Clinical Pharmacology',
    url: 'https://pubmed.ncbi.nlm.nih.gov/16236038/',
    doi: '10.1111/j.1365-2125.2005.02467.x',
    accessed: PUBMED_ACCESSED,
  },
  blanchardSawers1983: {
    id: 'blanchard-sawers-1983',
    citation: 'Blanchard & Sawers, 1983',
    title: 'The absolute bioavailability of caffeine in man.',
    publication: 'European Journal of Clinical Pharmacology',
    url: 'https://pubmed.ncbi.nlm.nih.gov/6832208/',
    doi: '10.1007/BF00613933',
    accessed: PUBMED_ACCESSED,
  },
  seng2009: {
    id: 'seng-2009',
    citation: 'Seng et al., 2009',
    title:
      'Population pharmacokinetics of caffeine in healthy male adults using mixed-effects models.',
    publication: 'Journal of Clinical Pharmacy and Therapeutics',
    url: 'https://pubmed.ncbi.nlm.nih.gov/19125908/',
    doi: '10.1111/j.1365-2710.2008.00976.x',
    accessed: PUBMED_ACCESSED,
  },
  gardiner2023: {
    id: 'gardiner-2023',
    citation: 'Gardiner et al., 2023',
    title: 'The effect of caffeine on subsequent sleep: A systematic review and meta-analysis.',
    publication: 'Sleep Medicine Reviews',
    url: 'https://pubmed.ncbi.nlm.nih.gov/36870101/',
    doi: '10.1016/j.smrv.2023.101764',
    accessed: PUBMED_ACCESSED,
  },
  mclellan2016: {
    id: 'mclellan-2016',
    citation: 'McLellan et al., 2016',
    title:
      "A review of caffeine's effects on cognitive, physical and occupational performance.",
    publication: 'Neuroscience and Biobehavioral Reviews',
    url: 'https://pubmed.ncbi.nlm.nih.gov/27612937/',
    doi: '10.1016/j.neubiorev.2016.09.001',
    accessed: PUBMED_ACCESSED,
  },
  lin2022: {
    id: 'lin-2022',
    citation: 'Lin et al., 2022',
    title: 'Time to Recover From Daily Caffeine Intake.',
    publication: 'Frontiers in Nutrition',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8849224',
    doi: '10.3389/fnut.2021.787225',
    accessed: SOURCE_RESEARCH_ACCESSED,
  },
  southward2018: {
    id: 'southward-2018',
    citation: 'Southward et al., 2018',
    title:
      'The Role of Genetics in Moderating the Inter-Individual Differences in the Ergogenicity of Caffeine.',
    publication: 'Nutrients',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6213712',
    doi: '10.3390/nu10101352',
    accessed: SOURCE_RESEARCH_ACCESSED,
  },
  thorn2012: {
    id: 'thorn-2012',
    citation: 'Thorn et al., 2012',
    title: 'PharmGKB summary: caffeine pathway.',
    publication: 'Pharmacogenetics and Genomics',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3381939',
    doi: '10.1097/FPC.0b013e3283505d5e',
    accessed: SOURCE_RESEARCH_ACCESSED,
  },
  james2020: {
    id: 'james-2020',
    citation: 'James, 2020',
    title:
      'Maternal caffeine consumption and pregnancy outcomes: a narrative review with implications for advice to mothers and mothers-to-be.',
    publication: 'BMJ Evidence-Based Medicine',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8165152',
    doi: '10.1136/bmjebm-2020-111432',
    accessed: SOURCE_RESEARCH_ACCESSED,
  },
  healthCanada2017: {
    id: 'health-canada-2017',
    citation: 'Health Canada, 2017',
    title:
      'Health Canada is advising Canadians about safe levels of caffeine consumption',
    publication: 'Health Canada',
    url: 'https://recalls-rappels.canada.ca/en/alert-recall/health-canada-advising-canadians-about-safe-levels-caffeine-consumption',
    accessed: SOURCE_RESEARCH_ACCESSED,
  },
  efsaCaffeine: {
    id: 'efsa-caffeine',
    citation: 'European Food Safety Authority (EFSA)',
    title: 'Caffeine',
    publication: 'European Food Safety Authority',
    url: 'https://www.efsa.europa.eu/en/topics/topic/caffeine',
    accessed: SOURCE_RESEARCH_ACCESSED,
  },
  // Reused from the built-in presets, so the title, link, and access date live in one place
  // (Principle IV, 004 PD12).
  fdaSpillingTheBeans: {
    id: 'fda-spilling-the-beans',
    citation: 'U.S. Food and Drug Administration (FDA)',
    title: FDA_SPILLING_THE_BEANS.title,
    publication: FDA_SPILLING_THE_BEANS.publisher,
    url: FDA_SPILLING_THE_BEANS.url,
    accessed: FDA_SPILLING_THE_BEANS.accessed,
  },
  nasem2014: {
    id: 'nasem-2014',
    citation: 'National Academies of Sciences, Engineering, and Medicine (NASEM), 2014',
    title:
      'Caffeine in Food and Dietary Supplements: Examining Safety: Workshop Summary',
    publication: 'National Academies Press',
    url: 'https://www.nationalacademies.org/read/18607/chapter/2',
    accessed: SOURCE_RESEARCH_ACCESSED,
  },
} satisfies Record<string, AboutSource>;

/**
 * Every source on the About page, in the order the page cites them.
 */
export const ABOUT_SOURCES: readonly AboutSource[] = Object.values(SOURCES);
