import { type CreativeCatalog, type CreativeIdea } from '../types/creative-idea';

const HARDCODED_CATALOG: CreativeCatalog = {
	ideas: [
		{
			id: 'hero-section',
			title: 'Hero section',
			description:
				'A full-width hero with headline, supporting text, and a primary call-to-action button using V4 atomic widgets.',
			previewUrl: 'https://assets.elementor.com/v4-promotion/v1/images/pop_up_combine_widgets.webp',
			prompt:
				'Create a responsive hero section for my page: large heading, short subheading, primary CTA button, and a subtle background. Use V4 atomic widgets only.',
		},
		{
			id: 'pricing-table',
			title: 'Pricing table',
			description: 'A three-column pricing comparison with feature lists and highlighted recommended plan.',
			previewUrl: 'https://assets.elementor.com/v4-promotion/v1/images/pop_up_design_systems.webp',
			prompt:
				'Build a three-tier pricing table with plan names, prices, feature bullets, and one highlighted recommended plan. Use V4 atomic layout and typography.',
		},
		{
			id: 'faq-section',
			title: 'FAQ section',
			description: 'A clean FAQ block with collapsible questions and readable body copy.',
			previewUrl: 'https://assets.elementor.com/v4-promotion/v1/images/pop_up_consistent_styling.webp',
			prompt:
				'Add an FAQ section with at least five questions and answers in a collapsible accordion pattern suited for V4 atomic elements.',
		},
	],
};

export function getCreativeCatalog(): CreativeCatalog {
	const configCatalog = readCatalogFromConfig();

	return configCatalog?.ideas.length ? configCatalog : HARDCODED_CATALOG;
}

export function getCreativeIdeas(): CreativeIdea[] {
	return getCreativeCatalog().ideas;
}

function readCatalogFromConfig(): CreativeCatalog | null {
	const ideas = window.elementor?.config?.creativeCatalog?.ideas;

	if ( ! Array.isArray( ideas ) || ideas.length === 0 ) {
		return null;
	}

	return { ideas: ideas.filter( isCreativeIdea ) };
}

function isCreativeIdea( value: unknown ): value is CreativeIdea {
	if ( typeof value !== 'object' || value === null ) {
		return false;
	}

	const idea = value as Record< string, unknown >;

	return (
		typeof idea.id === 'string' &&
		typeof idea.title === 'string' &&
		typeof idea.description === 'string' &&
		typeof idea.previewUrl === 'string' &&
		typeof idea.prompt === 'string'
	);
}