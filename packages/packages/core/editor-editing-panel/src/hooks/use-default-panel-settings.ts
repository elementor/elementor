import { type Element } from '@elementor/editor-elements';

import { useElement } from '../contexts/element-context';

type Defaults = {
	defaultSectionsExpanded: Record< string, string[] >;
	defaultTab: string;
};

// Picks defaults for one element, where its type alone can't tell, e.g. a composite widget whose root is a container.
type DefaultsResolver = ( element: Element ) => Defaults | null;

export type { Defaults as ElementPanelDefaults, DefaultsResolver as ElementPanelDefaultsResolver };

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

export function registerElementPanelDefaults( type: string, defaults: Defaults ): void {
	elementPanelDefaults[ type ] = defaults;
}

const resolvers = new Set< DefaultsResolver >();

export function registerElementPanelDefaultsResolver( resolver: DefaultsResolver ): () => void {
	resolvers.add( resolver );

	return () => resolvers.delete( resolver );
}

const resolveDefaults = ( element: Element ): Defaults | null => {
	for ( const resolver of resolvers ) {
		const defaults = resolver( element );

		if ( defaults ) {
			return defaults;
		}
	}

	return null;
};

export const useDefaultPanelSettings = () => {
	const { element } = useElement();
	return resolveDefaults( element ) ?? elementPanelDefaults[ element.type ] ?? fallbackEditorSettings;
};
