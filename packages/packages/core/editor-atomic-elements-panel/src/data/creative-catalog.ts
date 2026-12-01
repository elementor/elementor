import { type CreativeCatalog, type CreativeIdea, type CreativeSection } from '../types/creative-idea';

const PROMOTION_IMAGE = {
	combine: 'https://assets.elementor.com/v4-promotion/v1/images/pop_up_combine_widgets.webp',
	designSystems: 'https://assets.elementor.com/v4-promotion/v1/images/pop_up_design_systems.webp',
	styling: 'https://assets.elementor.com/v4-promotion/v1/images/pop_up_consistent_styling.webp',
} as const;

const HARDCODED_CATALOG: CreativeCatalog = {
	sections: [
		{
			id: 'interactive-gallery',
			title: 'Interactive gallery',
			ideas: [
				{
					id: 'interactive-product-countdown',
					title: 'Product countdown',
					description: 'Countdown widget for product launches and limited offers.',
					previewUrl: PROMOTION_IMAGE.combine,
					prompt:
						'Create an interactive product countdown section with a headline, timer, and CTA using V4 atomic widgets.',
				},
				{
					id: 'interactive-comparison-slider',
					title: 'Comparison slider',
					description: 'Before and after comparison slider for visual storytelling.',
					previewUrl: PROMOTION_IMAGE.designSystems,
					prompt:
						'Build a before-and-after comparison slider with labels and accessible drag handle using V4 atomic widgets.',
				},
				{
					id: 'interactive-comparison-slider-alt',
					title: 'Comparison slider',
					description: 'Portfolio-style comparison for services or features.',
					previewUrl: PROMOTION_IMAGE.styling,
					prompt:
						'Design a comparison slider layout with two images, captions, and a short description block.',
				},
				{
					id: 'interactive-quiz',
					title: 'Interactive Quiz',
					description: 'Lead-gen quiz block with multiple steps.',
					previewUrl: PROMOTION_IMAGE.combine,
					prompt:
						'Add a multi-step interactive quiz section with questions, answers, and a results summary using V4 atoms.',
				},
			],
		},
		{
			id: 'layouts',
			title: 'Layouts',
			ideas: [
				{
					id: 'layout-hero-section',
					title: 'Hero section',
					description:
						'A full-width hero with headline, supporting text, and a primary call-to-action button using V4 atomic widgets.',
					previewUrl: PROMOTION_IMAGE.combine,
					prompt:
						'Create a responsive hero section for my page: large heading, short subheading, primary CTA button, and a subtle background. Use V4 atomic widgets only.',
				},
				{
					id: 'layout-pricing-table',
					title: 'Pricing table',
					description: 'A three-column pricing comparison with feature lists and highlighted recommended plan.',
					previewUrl: PROMOTION_IMAGE.designSystems,
					prompt:
						'Build a three-tier pricing table with plan names, prices, feature bullets, and one highlighted recommended plan. Use V4 atomic layout and typography.',
				},
			],
		},
		{
			id: 'content',
			title: 'Content',
			ideas: [
				{
					id: 'content-faq-section',
					title: 'FAQ section',
					description: 'A clean FAQ block with collapsible questions and readable body copy.',
					previewUrl: PROMOTION_IMAGE.styling,
					prompt:
						'Add an FAQ section with at least five questions and answers in a collapsible accordion pattern suited for V4 atomic elements.',
				},
			],
		},
	],
};

export function getCreativeCatalog(): CreativeCatalog {
	const configCatalog = readCatalogFromConfig();

	return configCatalog?.sections.length ? configCatalog : HARDCODED_CATALOG;
}

export function getCreativeSections(): CreativeSection[] {
	return getCreativeCatalog().sections;
}

export function getCreativeIdeas(): CreativeIdea[] {
	return getCreativeSections().flatMap( ( section ) => section.ideas );
}

function readCatalogFromConfig(): CreativeCatalog | null {
	const config = window.elementor?.config?.creativeCatalog;

	if ( ! config ) {
		return null;
	}

	if ( Array.isArray( config.sections ) && config.sections.length > 0 ) {
		const sections = config.sections.filter( isCreativeSection );

		return sections.length > 0 ? { sections } : null;
	}

	if ( Array.isArray( config.ideas ) && config.ideas.length > 0 ) {
		const ideas = config.ideas.filter( isCreativeIdea );

		return ideas.length > 0 ? { sections: [ { id: 'default', title: 'Ideas', ideas } ] } : null;
	}

	return null;
}

function isCreativeSection( value: unknown ): value is CreativeSection {
	if ( typeof value !== 'object' || value === null ) {
		return false;
	}

	const section = value as Record< string, unknown >;

	return (
		typeof section.id === 'string' &&
		typeof section.title === 'string' &&
		Array.isArray( section.ideas ) &&
		section.ideas.every( isCreativeIdea )
	);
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