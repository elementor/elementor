import {
	applyDimensionsSideOverrides,
	buildTypographyPatch,
	normalizeTextAlignForControl,
	parseCssBorderShorthand,
} from '../v3/css-value-parsers';
import { type V3ControlsMap } from '../v3/types';

describe( 'parseCssBorderShorthand', () => {
	it( 'parses width, style, and color in any token order', () => {
		// Arrange & Act & Assert
		expect( parseCssBorderShorthand( '2px solid #ff0000' ) ).toEqual( {
			width: '2px',
			style: 'solid',
			color: '#ff0000',
		} );
		expect( parseCssBorderShorthand( 'dashed 1px rgb(0, 0, 0)' ) ).toEqual( {
			width: '1px',
			style: 'dashed',
			color: 'rgb(0, 0, 0)',
		} );
		expect( parseCssBorderShorthand( 'none' ) ).toEqual( { style: 'none' } );
		expect( parseCssBorderShorthand( '   ' ) ).toBeNull();
	} );
} );

describe( 'normalizeTextAlignForControl', () => {
	it( 'maps left/right to start/end when control options use logical keys', () => {
		// Arrange
		const logicalControl = { type: 'choose', options: { start: 'Start', center: 'Center', end: 'End' } };
		const physicalControl = { type: 'choose', options: { left: 'Left', right: 'Right' } };

		// Act & Assert
		expect( normalizeTextAlignForControl( 'left', logicalControl ) ).toBe( 'start' );
		expect( normalizeTextAlignForControl( 'right', logicalControl ) ).toBe( 'end' );
		expect( normalizeTextAlignForControl( 'left', physicalControl ) ).toBe( 'left' );
	} );
} );

describe( 'buildTypographyPatch', () => {
	const controls: V3ControlsMap = {
		typography_typography: { type: 'popover_toggle' },
		typography_font_size: { type: 'slider' },
		typography_line_height: { type: 'slider' },
		typography_font_weight: { type: 'select' },
	};

	it( 'parses valid typography values and sets the typography switch', () => {
		// Arrange & Act
		const result = buildTypographyPatch(
			{ 'font-size': '24px', 'line-height': '1.5', 'font-weight': 'bold' },
			controls
		);

		// Assert
		expect( result.claimedKeys ).toEqual( [ 'font-size', 'font-weight', 'line-height' ] );
		expect( result.settings ).toEqual( {
			typography_font_size: { size: 24, unit: 'px' },
			typography_line_height: { size: 1.5, unit: 'em' },
			typography_font_weight: '700',
			typography_typography: 'custom',
		} );
	} );

	it( 'leaves unparseable slider typography values unclaimed', () => {
		// Arrange & Act
		const result = buildTypographyPatch(
			{ 'font-size': 'large', 'line-height': 'clamp(1rem, 2vw, 2rem)' },
			controls
		);

		// Assert
		expect( result.claimedKeys ).toEqual( [] );
		expect( result.settings ).toEqual( {} );
	} );
} );

describe( 'applyDimensionsSideOverrides', () => {
	const controls: V3ControlsMap = {
		_margin: { type: 'dimensions' },
	};

	it( 'leaves shorthand unclaimed when it contains non-numeric tokens like auto', () => {
		// Arrange & Act
		const result = applyDimensionsSideOverrides( { margin: '0 auto' }, 'margin', '_margin', controls );

		// Assert
		expect( result.claimedKeys ).toEqual( [] );
		expect( result.value ).toBeUndefined();
	} );

	it( 'leaves unparseable side overrides unclaimed without writing raw strings', () => {
		// Arrange & Act
		const result = applyDimensionsSideOverrides(
			{ 'margin-top': 'auto', 'margin-bottom': '16px' },
			'margin',
			'_margin',
			controls
		);

		// Assert
		expect( result.claimedKeys ).toEqual( [ 'margin-bottom' ] );
		expect( result.value ).toEqual( {
			top: '',
			right: '',
			bottom: '16',
			left: '',
			unit: 'px',
			isLinked: false,
		} );
	} );

	it( 'leaves sides unclaimed when side units differ', () => {
		// Arrange & Act
		const result = applyDimensionsSideOverrides(
			{ 'margin-top': '10px', 'margin-left': '2em' },
			'margin',
			'_margin',
			controls
		);

		// Assert
		expect( result.claimedKeys ).toEqual( [] );
		expect( result.value ).toBeUndefined();
	} );
} );
