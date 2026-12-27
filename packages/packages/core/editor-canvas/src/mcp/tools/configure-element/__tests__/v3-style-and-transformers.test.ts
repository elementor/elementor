import { applyV3CommonStyle } from '../v3/apply-v3-common-style';
import { getV3WidgetTransformer, registerV3WidgetTransformer, unregisterV3WidgetTransformer } from '../v3/transformers';
import { headingV3Transformer } from '../v3/transformers/heading';
import { type V3ControlsMap, type V3WidgetTransformer } from '../v3/types';

describe( 'V3 per-widget style transformers', () => {
	const headingControls: V3ControlsMap = {
		title_color: { type: 'color' },
		align: { type: 'choose', options: { start: 'Start', center: 'Center' } },
		typography_font_size: { type: 'slider', size_units: [ 'px' ] },
		typography_typography: { type: 'select' },
	};

	it( 'maps heading CSS to native controls and leaves unclaimed CSS', () => {
		// Arrange
		const style = {
			color: '#111',
			'text-align': 'left',
			'font-size': '20px',
			'box-shadow': '0 0 0 #000',
		};

		// Act
		const transformStyle = headingV3Transformer.transformStyle;
		if ( ! transformStyle ) {
			throw new Error( 'Expected heading transformStyle to be defined' );
		}
		const result = transformStyle( style, headingControls );

		// Assert
		expect( result.settings.title_color ).toBe( '#111' );
		expect( result.settings.align ).toBe( 'start' );
		expect( result.settings.typography_font_size ).toEqual( { size: 20, unit: 'px' } );
		expect( result.settings.typography_typography ).toBe( 'custom' );
		expect( result.remainingStyle ).toEqual( { 'box-shadow': '0 0 0 #000' } );
	} );

	it( 'allows custom transformers to override built-in registry entries', () => {
		// Arrange
		const custom: V3WidgetTransformer = {
			widgetType: 'heading',
			transformStyle: () => ( {
				settings: { title_color: '#custom' },
				remainingStyle: {},
			} ),
		};
		registerV3WidgetTransformer( custom );

		try {
			// Act
			const transformer = getV3WidgetTransformer( 'heading' );

			// Assert
			expect( transformer?.transformStyle?.( { color: '#111' }, headingControls ).settings.title_color ).toBe(
				'#custom'
			);
		} finally {
			unregisterV3WidgetTransformer( 'heading' );
			registerV3WidgetTransformer( headingV3Transformer );
		}
	} );

	it( 'leaves unparseable container width/gap, invalid flex keywords, and unparseable text-editor column-gap unclaimed', () => {
		// Arrange
		const containerControls: V3ControlsMap = {
			flex_align_items: { type: 'choose', options: { 'flex-start': 'Start', center: 'Center' } },
			flex_justify_content: { type: 'choose', options: { 'flex-start': 'Start', center: 'Center' } },
			flex_gap: { type: 'gaps' },
			content_width: { type: 'select' },
			width: { type: 'slider' },
		};
		const textControls: V3ControlsMap = {
			column_gap: { type: 'slider' },
		};

		// Act
		const containerRes = getV3WidgetTransformer( 'container' )?.transformStyle?.(
			{
				'align-items': 'start',
				'justify-content': 'normal',
				gap: 'calc(10px + 1rem)',
				width: 'auto',
			},
			containerControls
		);
		const textRes = getV3WidgetTransformer( 'text-editor' )?.transformStyle?.(
			{ 'column-gap': 'normal' },
			textControls
		);

		// Assert
		expect( containerRes?.settings ).toEqual( { flex_align_items: 'flex-start' } );
		expect( containerRes?.remainingStyle ).toEqual( {
			'justify-content': 'normal',
			gap: 'calc(10px + 1rem)',
			width: 'auto',
		} );
		expect( textRes?.settings ).toEqual( {} );
		expect( textRes?.remainingStyle ).toEqual( { 'column-gap': 'normal' } );
	} );

	it( 'maps button, text-editor, image, and container styles via built-in transformers', () => {
		// Arrange
		const buttonControls: V3ControlsMap = {
			button_text_color: { type: 'color' },
			background_background: { type: 'select' },
			background_color: { type: 'color' },
			text_padding: { type: 'dimensions' },
			border_radius: { type: 'dimensions' },
		};
		const containerControls: V3ControlsMap = {
			flex_direction: { type: 'choose' },
			flex_gap: { type: 'gaps' },
			min_height: { type: 'slider' },
			content_width: { type: 'select' },
			width: { type: 'slider' },
		};
		const imageControls: V3ControlsMap = {
			width: { type: 'slider' },
			space: { type: 'slider' },
			'object-fit': { type: 'select' },
			image_border_radius: { type: 'dimensions' },
		};
		const textControls: V3ControlsMap = {
			text_color: { type: 'color' },
			text_columns: { type: 'select' },
			column_gap: { type: 'slider' },
		};

		// Act
		const buttonRes = getV3WidgetTransformer( 'button' )?.transformStyle?.(
			{ color: '#fff', 'background-color': '#00f', padding: '8px 16px', 'border-radius': '6px' },
			buttonControls
		);
		const containerRes = getV3WidgetTransformer( 'container' )?.transformStyle?.(
			{ 'flex-direction': 'row', gap: '16px', 'min-height': '200px', width: '100%' },
			containerControls
		);
		const imageRes = getV3WidgetTransformer( 'image' )?.transformStyle?.(
			{ width: '300px', 'max-width': '100%', 'object-fit': 'cover', 'border-radius': '8px' },
			imageControls
		);
		const textRes = getV3WidgetTransformer( 'text-editor' )?.transformStyle?.(
			{ color: '#333', columns: '2', 'column-gap': '24px' },
			textControls
		);

		// Assert
		expect( buttonRes?.settings ).toMatchObject( {
			button_text_color: '#fff',
			background_background: 'classic',
			background_color: '#00f',
			text_padding: { top: '8', right: '16', bottom: '8', left: '16' },
			border_radius: { top: '6', right: '6', bottom: '6', left: '6' },
		} );
		expect( containerRes?.settings ).toMatchObject( {
			flex_direction: 'row',
			flex_gap: { row: '16', column: '16', unit: 'px', isLinked: true },
			min_height: { size: 200, unit: 'px' },
			content_width: 'full',
			width: { size: 100, unit: '%' },
		} );
		expect( imageRes?.settings ).toMatchObject( {
			width: { size: 300, unit: 'px' },
			space: { size: 100, unit: '%' },
			'object-fit': 'cover',
			image_border_radius: { top: '8', right: '8', bottom: '8', left: '8' },
		} );
		expect( textRes?.settings ).toMatchObject( {
			text_color: '#333',
			text_columns: '2',
			column_gap: { size: 24, unit: 'px' },
		} );
	} );
} );

describe( 'applyV3CommonStyle', () => {
	it( 'maps prefixed wrapper controls for widgets', () => {
		// Arrange
		const controls: V3ControlsMap = {
			_margin: { type: 'dimensions' },
			_padding: { type: 'dimensions' },
			_background_color: { type: 'color' },
			_background_background: { type: 'select' },
			_border_border: { type: 'select' },
			_border_width: { type: 'dimensions' },
			_border_color: { type: 'color' },
			_border_radius: { type: 'dimensions' },
			_z_index: { type: 'number' },
		};

		// Act
		const { settings } = applyV3CommonStyle(
			{
				margin: '10px',
				padding: '5px 10px',
				'padding-top': '12px',
				'background-color': '#fff',
				border: '1px solid #000',
				'border-radius': '4px',
				'z-index': '2',
			},
			controls,
			{ elementType: 'heading' }
		);

		// Assert
		expect( settings._margin ).toMatchObject( { top: '10', isLinked: true } );
		expect( settings._padding ).toMatchObject( {
			top: '12',
			right: '10',
			bottom: '5',
			left: '10',
			isLinked: false,
		} );
		expect( settings._background_background ).toBe( 'classic' );
		expect( settings._background_color ).toBe( '#fff' );
		expect( settings._border_border ).toBe( 'solid' );
		expect( settings._z_index ).toBe( 2 );
	} );

	it( 'falls back unmapped width to custom_css warning when width controls are absent', () => {
		// Arrange
		const controls: V3ControlsMap = {};

		// Act
		const { settings, warnings } = applyV3CommonStyle( { width: '200px' }, controls, {
			elementType: 'heading',
		} );

		// Assert
		expect( settings ).toEqual( {} );
		expect( warnings[ 0 ] ).toContain( 'width' );
	} );

	it( 'maps unprefixed wrapper controls for layout elements', () => {
		// Arrange
		const controls: V3ControlsMap = {
			margin: { type: 'dimensions' },
			padding: { type: 'dimensions' },
		};

		// Act
		const { settings } = applyV3CommonStyle( { margin: '8px', padding: '4px' }, controls, {
			elementType: 'container',
		} );

		// Assert
		expect( settings.margin ).toMatchObject( { top: '8' } );
		expect( settings.padding ).toMatchObject( { top: '4' } );
	} );

	it( 'merges custom_css when the control exists', () => {
		// Arrange
		const controls: V3ControlsMap = {
			custom_css: { type: 'code' },
		};

		// Act
		const { settings, warnings } = applyV3CommonStyle( { 'box-shadow': '0 1px 2px #000' }, controls, {
			elementType: 'heading',
			existingSettings: { custom_css: '.existing { color: red; }' },
		} );

		// Assert
		expect( settings.custom_css ).toContain( 'box-shadow: 0 1px 2px #000' );
		expect( settings.custom_css ).toContain( '.existing' );
		expect( warnings ).toEqual( [] );
	} );

	it( 'warns when custom_css is unavailable', () => {
		// Arrange
		const controls: V3ControlsMap = {};

		// Act
		const { settings, warnings } = applyV3CommonStyle( { filter: 'blur(2px)' }, controls, {
			elementType: 'heading',
		} );

		// Assert
		expect( settings ).toEqual( {} );
		expect( warnings[ 0 ] ).toMatch( /Elementor Pro/ );
		expect( warnings[ 0 ] ).toContain( 'filter' );
	} );
} );
