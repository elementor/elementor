import { type Element } from '@elementor/editor-elements';

import { useElement } from '../contexts/element-context';

type Defaults = {
	defaultSectionsExpanded: Record< string, string[] >;
	defaultTab: string;
};

// Matches elements that need their own defaults where the type alone can't tell, e.g. a composite widget whose root is a container.
type ElementCondition = ( element: Element ) => boolean;

export type { Defaults as ElementPanelDefaults, ElementCondition as ElementPanelDefaultsCondition };

const fallbackEditorSettings: Defaults = {
	defaultSectionsExpanded: {
		settings: [ 'content', 'settings' ],
		style: [],
	},
	defaultTab: 'settings',
};

// Menu layers keep their Settings section (ID and the like) closed, so the element's own options come first.
const contentOnlyExpanded: Defaults = {
	defaultSectionsExpanded: {
		settings: [ 'content' ],
		style: [],
	},
	defaultTab: 'settings',
};

const elementPanelDefaults: Record< string, Defaults > = {
	'e-menu': {
		defaultSectionsExpanded: {
			settings: [ 'content', 'menu-settings' ],
			style: [],
		},
		defaultTab: 'settings',
	},
	// Pinned, not left to the fallback: the Menu item keeps Submenu and Settings (which holds Link) open.
	'e-menu-item': {
		defaultSectionsExpanded: {
			settings: [ 'content', 'settings' ],
			style: [],
		},
		defaultTab: 'settings',
	},
	'e-menu-submenu': contentOnlyExpanded,
	'e-menu-submenu-trigger': contentOnlyExpanded,
	'e-div-block': {
		defaultSectionsExpanded: fallbackEditorSettings.defaultSectionsExpanded,
		defaultTab: 'style',
	},
	'e-flexbox': {
		defaultSectionsExpanded: fallbackEditorSettings.defaultSectionsExpanded,
		defaultTab: 'style',
	},
	'e-grid': {
		defaultSectionsExpanded: fallbackEditorSettings.defaultSectionsExpanded,
		defaultTab: 'style',
	},
	'e-divider': {
		defaultSectionsExpanded: fallbackEditorSettings.defaultSectionsExpanded,
		defaultTab: 'style',
	},
};

const conditionalDefaults: Array< { condition: ElementCondition; defaults: Defaults } > = [];

// Registers defaults by element type, or by a condition on the element. Conditions are checked first.
export function registerElementPanelDefaults( match: string | ElementCondition, defaults: Defaults ): void {
	if ( typeof match === 'string' ) {
		elementPanelDefaults[ match ] = defaults;

		return;
	}

	conditionalDefaults.push( { condition: match, defaults } );
}

const getConditionalDefaults = ( element: Element ): Defaults | undefined =>
	conditionalDefaults.find( ( { condition } ) => condition( element ) )?.defaults;

export const useDefaultPanelSettings = () => {
	const { element } = useElement();
	return getConditionalDefaults( element ) ?? elementPanelDefaults[ element.type ] ?? fallbackEditorSettings;
};
