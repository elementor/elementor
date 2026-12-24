import { type MCPRegistryEntry, ResourceTemplate } from '@elementor/editor-mcp';

import { readSiteResource } from './site-resource';

export const CODE_EFFECTS_GUIDE_URI = 'elementor://interactions/code-effects';
export const CODE_EFFECTS_GUIDE_SECTION_TEMPLATE = `${ CODE_EFFECTS_GUIDE_URI }/{+section}`;

const UNAVAILABLE_TEXT =
	'The code effects guide is not available on this site: it needs Elementor Pro with code interactions on.';

const guideContents = async ( uri: string ) => ( {
	contents: [
		{
			uri,
			mimeType: 'text/markdown',
			text: ( await readSiteResource( uri ) ) ?? UNAVAILABLE_TEXT,
		},
	],
} );

/**
 * The code effects guide (index and sections) lives on the site, under Pro. The agent's resource
 * reader reaches editor resources, so the editor mirrors the guide here and reads the site's copy.
 *
 * @param reg
 */
export const initCodeEffectsGuideResource = ( reg: MCPRegistryEntry ) => {
	const { resource } = reg;

	resource(
		'code-effects-guide',
		CODE_EFFECTS_GUIDE_URI,
		{
			description:
				"Code effects guide: how to write the Motion script of an interaction item's animation.code_effect. Read it before writing a code effect; its index names the sections to read next.",
		},
		async () => guideContents( CODE_EFFECTS_GUIDE_URI )
	);

	resource(
		'code-effects-guide-section',
		new ResourceTemplate( CODE_EFFECTS_GUIDE_SECTION_TEMPLATE, { list: undefined } ),
		{
			description:
				'One section of the code effects guide, such as triggers, params, markup, options, events or patterns/scroll, as the guide index names them.',
		},
		async ( uri ) => guideContents( uri.toString() )
	);
};
