import { init as initEditorControls } from '@elementor/editor-controls';

import { init } from '../init';

jest.mock( '@elementor/editor-controls', () => ( {
	...jest.requireActual( '@elementor/editor-controls' ),
	init: jest.fn(),
} ) );
jest.mock( '@elementor/editor', () => ( { injectIntoLogic: jest.fn() } ) );
jest.mock( '@elementor/editor-panels', () => ( {
	...jest.requireActual( '@elementor/editor-panels' ),
	registerPanel: jest.fn(),
} ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	blockCommand: jest.fn(),
} ) );
jest.mock( '../components/promotions/init', () => ( { init: jest.fn() } ) );
jest.mock( '../controls-registry/element-controls/registry', () => ( { registerElementControls: jest.fn() } ) );
jest.mock( '../dynamics/init', () => ( { init: jest.fn() } ) );
jest.mock( '../reset-style-props', () => ( { initResetStyleProps: jest.fn() } ) );
jest.mock( '../styles-inheritance/init', () => ( { init: jest.fn() } ) );

describe( 'editing panel init', () => {
	it( 'does not initialize editor-controls, which initializes itself from its own package bundle', () => {
		// Act
		init();

		// Assert
		expect( initEditorControls ).not.toHaveBeenCalled();
	} );
} );
