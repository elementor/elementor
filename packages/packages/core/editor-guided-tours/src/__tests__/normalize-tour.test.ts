import { MAX_STEPS, normalizeTourRequest, stripHtml } from '../normalize-tour';

const step = ( overrides = {} ) => ( { target: 'Publish', title: 'Publish', text: 'Saves the page.', ...overrides } );

describe( 'stripHtml', () => {
	it( 'removes tags, decodes common entities and collapses whitespace', () => {
		expect( stripHtml( '<b>Hello</b>&nbsp;&amp;   <script>alert(1)</script>world' ) ).toBe(
			'Hello & alert(1) world'
		);
	} );

	it( 'returns an empty string for non-strings', () => {
		expect( stripHtml( undefined ) ).toBe( '' );
		expect( stripHtml( 42 ) ).toBe( '' );
	} );
} );

describe( 'normalizeTourRequest', () => {
	it( 'accepts a well-formed request and defaults clickBeforeNext to false', () => {
		// Act.
		const result = normalizeTourRequest( {
			title: 'Publishing',
			intro: 'Two steps.',
			steps: [
				step(),
				step( { target: 'panel:Size#0', side: 'left', clickBeforeNext: true, rightClickBeforeNext: false } ),
				step( { target: 'panel:Color#0' } ),
			],
		} );

		// Assert.
		expect( result.errors ).toEqual( [] );
		expect( result.title ).toBe( 'Publishing' );
		expect( result.intro ).toBe( 'Two steps.' );
		expect( result.steps ).toEqual( [
			{
				target: 'Publish',
				title: 'Publish',
				text: 'Saves the page.',
				side: undefined,
				clickBeforeNext: false,
				rightClickBeforeNext: false,
			},
			{
				target: 'panel:Size#0',
				title: 'Publish',
				text: 'Saves the page.',
				side: 'left',
				clickBeforeNext: true,
				rightClickBeforeNext: false,
			},
			{
				target: 'panel:Color#0',
				title: 'Publish',
				text: 'Saves the page.',
				side: undefined,
				clickBeforeNext: false,
				rightClickBeforeNext: false,
			},
		] );
	} );

	it( 'strips HTML from every text field', () => {
		// Act.
		const result = normalizeTourRequest( {
			intro: '<p>Intro</p>',
			steps: [ step( { target: '<i>Publish</i>', title: '<h1>Title</h1>', text: 'A <a href="#">link</a>.' } ) ],
		} );

		// Assert.
		expect( result.intro ).toBe( 'Intro' );
		expect( result.steps[ 0 ] ).toMatchObject( { target: 'Publish', title: 'Title', text: 'A link .' } );
	} );

	it( 'reports missing fields per step', () => {
		// Act.
		const result = normalizeTourRequest( {
			steps: [ step( { target: '' } ), step( { title: '<br>', text: undefined } ), step() ],
		} );

		// Assert.
		expect( result.errors ).toEqual( [
			'Step 1: target is required.',
			'Step 2: title is required.',
			'Step 2: text is required.',
		] );
	} );

	it( 'rejects an unknown side', () => {
		expect( normalizeTourRequest( { steps: [ step( { side: 'middle' } ), step(), step() ] } ).errors ).toEqual( [
			'Step 1: side must be one of top, right, bottom, left.',
		] );
	} );

	it( 'rejects a missing, empty or oversized step list', () => {
		expect( normalizeTourRequest( {} ).errors ).toEqual( [ 'steps must be an array.' ] );
		expect( normalizeTourRequest( { steps: [] } ).errors[ 0 ] ).toContain( 'At least 3 steps are required' );

		const tooMany = normalizeTourRequest( { steps: Array.from( { length: MAX_STEPS + 1 }, () => step() ) } );
		expect( tooMany.errors ).toEqual( [ `At most ${ MAX_STEPS } steps are allowed; got ${ MAX_STEPS + 1 }.` ] );
		expect( tooMany.steps ).toHaveLength( MAX_STEPS );
	} );

	it( 'clips long titles', () => {
		const result = normalizeTourRequest( { steps: [ step( { title: 'x'.repeat( 100 ) } ) ] } );

		expect( result.steps[ 0 ].title ).toHaveLength( 80 );
		expect( result.steps[ 0 ].title.endsWith( '…' ) ).toBe( true );
	} );
} );
