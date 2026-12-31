import { parseCssDimensions, parseCssGaps } from '../v3/css-value-parsers';
import { normalizeV3Props, resolveV3Control } from '../v3/normalize-v3-control-value';
import { type V3ControlsMap } from '../v3/types';

describe( 'parseCssDimensions and parseCssGaps mixed units', () => {
	it( 'returns null when dimensions tokens use different units', () => {
		// Arrange & Act & Assert
		expect( parseCssDimensions( '10px 2em' ) ).toBeNull();
		expect( parseCssDimensions( '10px 20px 5% 10px' ) ).toBeNull();
	} );

	it( 'allows unitless zero alongside an explicit unit in dimensions', () => {
		// Arrange & Act
		const result = parseCssDimensions( '0 2em' );

		// Assert
		expect( result ).toEqual( {
			top: '0',
			right: '2',
			bottom: '0',
			left: '2',
			unit: 'em',
			isLinked: false,
		} );
	} );

	it( 'returns null when gap tokens use different units', () => {
		// Arrange & Act & Assert
		expect( parseCssGaps( '10px 2em' ) ).toBeNull();
	} );
} );

describe( 'resolveV3Control', () => {
	it( 'resolves responsive suffix keys to the base control', () => {
		// Arrange
		const controls: V3ControlsMap = {
			title: { type: 'text' },
		};

		// Act
		const control = resolveV3Control( 'title_tablet', controls );

		// Assert
		expect( control?.type ).toBe( 'text' );
	} );
} );

describe( 'normalizeV3Props', () => {
	const baseControls: V3ControlsMap = {
		title: { type: 'text' },
		color_field: { type: 'color' },
		count: { type: 'number' },
		enabled: { type: 'switcher', return_value: 'on' },
		align: { type: 'select', options: { left: 'Left', center: 'Center' } },
		tags: { type: 'select2', multiple: true },
		single_tag: { type: 'select2' },
		size: { type: 'slider', size_units: [ 'px' ], default: { size: 10, unit: 'px' } },
		margin: { type: 'dimensions' },
		flex_gap: { type: 'gaps' },
		link: { type: 'url' },
		image: { type: 'media' },
		icon: { type: 'icons' },
		items: {
			type: 'repeater',
			fields: {
				label: { type: 'text' },
			},
		},
		section_heading: { type: 'section' },
		custom_control: { type: 'my-plugin-control' },
	};

	it( 'normalizes primitives and structured controls', () => {
		// Arrange
		const props = {
			title: 123,
			color_field: '#000',
			count: '12',
			enabled: true,
			align: 'left',
			tags: 'news',
			single_tag: [ 'one' ],
			size: '16px',
			margin: '10px 20px',
			flex_gap: '10px 20px',
			link: 'https://example.com',
			image: { id: 5, url: 'https://img.test/a.png' },
			icon: { value: 'fa fa-star', library: 'fa-solid' },
			items: [ { label: 'A' } ],
		};

		// Act
		const { settings, warnings } = normalizeV3Props( props, baseControls );

		// Assert
		expect( settings.title ).toBe( '123' );
		expect( settings.color_field ).toBe( '#000' );
		expect( settings.count ).toBe( 12 );
		expect( settings.enabled ).toBe( 'on' );
		expect( settings.tags ).toEqual( [ 'news' ] );
		expect( settings.single_tag ).toBe( 'one' );
		expect( settings.size ).toEqual( { size: 16, unit: 'px' } );
		expect( settings.margin ).toMatchObject( { top: '10', right: '20', isLinked: false } );
		expect( settings.flex_gap ).toMatchObject( { row: '10', column: '20', isLinked: false } );
		expect( settings.link ).toMatchObject( { url: 'https://example.com', is_external: false } );
		expect( settings.image ).toEqual( { id: 5, url: 'https://img.test/a.png' } );
		expect( settings.icon ).toEqual( { value: 'fa fa-star', library: 'fa-solid' } );
		expect( settings.items ).toEqual( [ { label: 'A', _id: expect.stringMatching( /^[a-z0-9]{7}$/ ) } ] );
		expect( warnings ).toEqual( [] );
	} );

	it( 'rejects blank strings and booleans for number controls', () => {
		// Arrange & Act
		const blankResult = normalizeV3Props( { count: '   ' }, baseControls );
		const emptyResult = normalizeV3Props( { count: '' }, baseControls );
		const boolResult = normalizeV3Props( { count: true }, baseControls );

		// Assert
		expect( blankResult.settings.count ).toBeUndefined();
		expect( blankResult.warnings ).toHaveLength( 1 );
		expect( emptyResult.settings.count ).toBeUndefined();
		expect( emptyResult.warnings ).toHaveLength( 1 );
		expect( boolResult.settings.count ).toBeUndefined();
		expect( boolResult.warnings ).toHaveLength( 1 );
	} );

	it( 'skips non-object repeater items with a warning and warns on unknown item keys', () => {
		// Arrange & Act
		const { settings, warnings } = normalizeV3Props(
			{
				items: [ null, 'bad', { label: 'Valid', extra_key: 'foo', _id: 'keep-id' } ],
			},
			baseControls
		);

		// Assert
		expect( settings.items ).toEqual( [ { label: 'Valid', extra_key: 'foo', _id: 'keep-id' } ] );
		expect( warnings.some( ( w ) => w.includes( 'index 0' ) ) ).toBe( true );
		expect( warnings.some( ( w ) => w.includes( 'index 1' ) ) ).toBe( true );
		expect( warnings.some( ( w ) => w.includes( 'extra_key' ) ) ).toBe( true );
	} );

	it( 'validates slider object size and choose options', () => {
		// Arrange
		const controls: V3ControlsMap = {
			...baseControls,
			choose_align: { type: 'choose', options: { start: 'Start', end: 'End' } },
		};

		// Act
		const validObj = normalizeV3Props( { size: { size: '16px' } }, controls );
		const invalidObj = normalizeV3Props( { size: { size: 'auto' }, choose_align: 'invalid' }, controls );

		// Assert
		expect( validObj.settings.size ).toEqual( { size: 16, unit: 'px' } );
		expect( validObj.warnings ).toEqual( [] );
		expect( invalidObj.settings.size ).toBeUndefined();
		expect( invalidObj.warnings.some( ( w ) => w.includes( 'size' ) ) ).toBe( true );
		expect( invalidObj.warnings.some( ( w ) => w.includes( 'invalid' ) ) ).toBe( true );
	} );

	it( 'handles responsive keys, null resets, skips, and pass-through warnings', () => {
		// Arrange
		const controls: V3ControlsMap = {
			...baseControls,
			choose_align: { type: 'choose', options: { start: 'Start' } },
		};

		// Act
		const { settings, warnings } = normalizeV3Props(
			{
				title_tablet: 'Tablet title',
				title: null,
				unknown_key: 'x',
				section_heading: 'ignored',
				custom_control: { plugin: true },
				align: 'unknown-option',
				enabled: false,
				count: 'not-a-number',
			},
			controls
		);

		// Assert
		expect( settings.title_tablet ).toBe( 'Tablet title' );
		expect( settings.title ).toBe( '' );
		expect( settings.enabled ).toBe( '' );
		expect( settings.custom_control ).toEqual( { plugin: true } );
		expect( warnings.some( ( w ) => w.includes( 'unknown_key' ) ) ).toBe( true );
		expect( warnings.some( ( w ) => w.includes( 'section_heading' ) ) ).toBe( true );
		expect( warnings.some( ( w ) => w.includes( 'unknown-option' ) ) ).toBe( true );
		expect( warnings.some( ( w ) => w.includes( 'my-plugin-control' ) ) ).toBe( true );
		expect( settings.count ).toBeUndefined();
	} );
} );
