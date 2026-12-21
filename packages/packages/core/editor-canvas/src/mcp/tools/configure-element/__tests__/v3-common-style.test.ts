import { applyV3CommonStyle } from '../v3/apply-v3-common-style';
import { type V3ControlsMap } from '../v3/types';

describe( 'applyV3CommonStyle', () => {
	const widgetControls: V3ControlsMap = {
		_margin: { type: 'dimensions' },
		_padding: { type: 'dimensions' },
		_background_background: { type: 'choose' },
		_background_color: { type: 'color' },
		_border_border: { type: 'select' },
		_border_width: { type: 'dimensions' },
		_border_color: { type: 'color' },
		_border_radius: { type: 'dimensions' },
		_z_index: { type: 'number' },
		_opacity: { type: 'slider' },
		_element_width: { type: 'select' },
		_element_custom_width: { type: 'slider' },
		custom_css: { type: 'code' },
	};

	it( 'maps prefixed wrapper controls including _opacity', () => {
		// Arrange & Act
		const { settings, warnings } = applyV3CommonStyle(
			{
				margin: '10px 20px',
				'background-color': '#112233',
				opacity: '0.5',
				'z-index': '10',
			},
			widgetControls,
			{ elementType: 'heading' }
		);

		// Assert
		expect( warnings ).toEqual( [] );
		expect( settings._margin ).toEqual( {
			top: '10',
			right: '20',
			bottom: '10',
			left: '20',
			unit: 'px',
			isLinked: false,
		} );
		expect( settings._background_background ).toBe( 'classic' );
		expect( settings._background_color ).toBe( '#112233' );
		expect( settings._opacity ).toEqual( { size: 0.5, unit: 'px' } );
		expect( settings._z_index ).toBe( 10 );
	} );

	it( 'dedupes and updates declarations when merging repeated custom_css calls', () => {
		// Arrange
		const existing = 'selector {\n  box-shadow: 0 2px 4px black;\n  filter: blur(2px);\n}';

		// Act
		const { settings } = applyV3CommonStyle(
			{
				'box-shadow': '0 4px 8px red',
				transform: 'scale(1.1)',
			},
			widgetControls,
			{ elementType: 'heading', existingSettings: { custom_css: existing } }
		);

		// Assert
		expect( settings.custom_css ).toBe(
			'selector {\n  box-shadow: 0 4px 8px red;\n  filter: blur(2px);\n  transform: scale(1.1);\n}'
		);
	} );

	it( 'rejects unsafe custom_css values that could break out of selector block', () => {
		// Arrange & Act
		const { settings, warnings } = applyV3CommonStyle(
			{
				transform: 'none; } body { display: none',
				'box-shadow': '0 2px 4px black',
			},
			widgetControls,
			{ elementType: 'heading' }
		);

		// Assert
		expect( settings.custom_css ).toBe( 'selector {\n  box-shadow: 0 2px 4px black;\n}' );
		expect( warnings ).toEqual( [ 'Rejected unsafe custom CSS declarations: transform.' ] );
	} );

	it( 'warns when custom_css control is absent (Core-only)', () => {
		// Arrange
		const coreControls: V3ControlsMap = {
			_margin: { type: 'dimensions' },
		};

		// Act
		const { settings, warnings } = applyV3CommonStyle( { transform: 'rotate(5deg)' }, coreControls, {
			elementType: 'heading',
		} );

		// Assert
		expect( settings.custom_css ).toBeUndefined();
		expect( warnings[ 0 ] ).toContain( 'transform' );
	} );
} );
