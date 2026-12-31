import { buildV3ControlsSchema } from '../v3/build-v3-controls-schema';
import { type V3ControlsMap } from '../v3/types';

jest.mock( '@elementor/editor-elements', () => ( {
	getWidgetsCache: jest.fn( () => ( {} ) ),
} ) );

describe( 'buildV3ControlsSchema', () => {
	it( 'collapses responsive suffix controls onto their base control', () => {
		// Arrange
		const controls: V3ControlsMap = {
			align: { type: 'choose', label: 'Alignment', options: { left: 'Left', center: 'Center' } },
			align_tablet: { type: 'choose', label: 'Alignment' },
			align_mobile: { type: 'choose', label: 'Alignment' },
		};

		// Act
		const schema = buildV3ControlsSchema( 'heading', controls );

		// Assert
		expect( schema ).toEqual( {
			version: 'v3',
			elementType: 'heading',
			properties: {
				align: {
					type: 'choose',
					label: 'Alignment',
					options: { left: 'Left', center: 'Center' },
					responsive: true,
				},
			},
		} );
	} );

	it( 'keeps controls whose name ends in a responsive suffix when no base control exists', () => {
		// Arrange
		const controls: V3ControlsMap = {
			hide_tablet: { type: 'switcher', label: 'Hide On Tablet' },
			hide_mobile: { type: 'switcher', label: 'Hide On Mobile' },
		};

		// Act
		const schema = buildV3ControlsSchema( 'heading', controls );

		// Assert
		expect( schema ).toEqual( {
			version: 'v3',
			elementType: 'heading',
			properties: {
				hide_tablet: { type: 'switcher', label: 'Hide On Tablet' },
				hide_mobile: { type: 'switcher', label: 'Hide On Mobile' },
			},
		} );
	} );

	it( 'includes nested repeater fields and filters UI-only controls', () => {
		// Arrange
		const controls: V3ControlsMap = {
			section_content: { type: 'section', label: 'Content' },
			tabs: {
				type: 'repeater',
				label: 'Tabs',
				fields: {
					tab_title: { type: 'text', label: 'Title', default: 'Tab #1' },
					tab_content: { type: 'wysiwyg', label: 'Content' },
				},
			},
		};

		// Act
		const schema = buildV3ControlsSchema( 'tabs', controls );

		// Assert
		expect( schema ).toEqual( {
			version: 'v3',
			elementType: 'tabs',
			properties: {
				tabs: {
					type: 'repeater',
					label: 'Tabs',
					fields: {
						tab_title: { type: 'text', label: 'Title', default: 'Tab #1' },
						tab_content: { type: 'wysiwyg', label: 'Content' },
					},
				},
			},
		} );
	} );

	it( 'returns null when all controls are UI-only or empty', () => {
		// Arrange
		const controls: V3ControlsMap = {
			section_content: { type: 'section', label: 'Content' },
			divider_1: { type: 'divider' },
		};

		// Act
		const schema = buildV3ControlsSchema( 'heading', controls );

		// Assert
		expect( schema ).toBeNull();
	} );
} );
