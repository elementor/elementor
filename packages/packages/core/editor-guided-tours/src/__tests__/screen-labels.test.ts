import { collectScreenLabels, getElementLabel, type ScreenLabelEntry } from '../screen-labels';

const EDITOR_HTML = `
<div id="elementor-editor-wrapper-v2">
	<aside class="e-editor-sidebar" aria-label="Editor sidebar">
		<button><span>Add Element</span></button>
		<button aria-label="Design System"><svg aria-hidden="true"></svg></button>
	</aside>
	<aside aria-label="Angie"><button>Send</button></aside>
	<header class="MuiAppBar-root">
		<button>Publish</button>
		<button aria-label="Structure"></button>
	</header>
</div>
<div id="elementor-editor-wrapper">
	<aside id="elementor-panel">
		<h2>Edit Loop</h2>
		<div role="tablist">
			<button role="tab" aria-selected="true">General</button>
			<button role="tab" aria-selected="false">Style</button>
		</div>
		<button aria-expanded="true"><h6>Layout</h6></button>
		<button>Div block</button><button aria-label="Add to Favorites"></button>
		<button>Loop</button><button aria-label="Add to Favorites"></button>
		<label for="size">Size</label><input id="size" />
		<label>Size</label>
		<div role="combobox" aria-expanded="false">Posts</div>
		<button aria-expanded="false">Display Conditions</button>
	</aside>
	<main id="elementor-preview"><button>Inside preview</button></main>
	<aside id="elementor-navigator" style="display:none"><button>Hidden element</button></aside>
</div>
<div class="driver-popover"><button>Next</button></div>
`;

const labelsOf = ( entries: ScreenLabelEntry[], region?: string ) =>
	entries.filter( ( entry ) => ! region || entry.region === region ).map( ( entry ) => entry.label );

describe( 'collectScreenLabels', () => {
	let hidden: Set< Element >;

	beforeEach( () => {
		document.body.innerHTML = EDITOR_HTML;
		hidden = new Set(
			Array.from( document.querySelectorAll( '[style*="display:none"], [style*="display:none"] *' ) )
		);
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockImplementation( function ( this: Element ) {
			const size = hidden.has( this ) ? 0 : 10;

			return {
				width: size,
				height: size,
				top: 0,
				left: 0,
				right: size,
				bottom: size,
				x: 0,
				y: 0,
				toJSON: () => ( {} ),
			};
		} );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	it( 'groups labels by region in reading order', () => {
		// Act.
		const entries = collectScreenLabels();

		// Assert.
		expect( labelsOf( entries, 'app-bar' ) ).toEqual( [ 'Publish', 'Structure' ] );
		expect( labelsOf( entries, 'sidebar' ) ).toEqual( [ 'Add Element', 'Design System' ] );
		expect( entries.map( ( entry ) => entry.region ) ).toEqual( [
			...entries.filter( ( e ) => 'app-bar' === e.region ).map( () => 'app-bar' ),
			...entries.filter( ( e ) => 'sidebar' === e.region ).map( () => 'sidebar' ),
			...entries.filter( ( e ) => 'panel' === e.region ).map( () => 'panel' ),
		] );
	} );

	it( 'never scans the preview, the AI panel, hidden regions or the tour popover', () => {
		// Act.
		const labels = labelsOf( collectScreenLabels() );

		// Assert.
		expect( labels ).not.toContain( 'Inside preview' );
		expect( labels ).not.toContain( 'Send' );
		expect( labels ).not.toContain( 'Hidden element' );
		expect( labels ).not.toContain( 'Next' );
	} );

	it( 'reads aria-label before visible text and skips text that duplicates its interactive wrapper', () => {
		// Act.
		const panel = collectScreenLabels().filter( ( entry ) => 'panel' === entry.region );

		// Assert.
		expect( labelsOf( panel ) ).toEqual( [
			'Edit Loop',
			'General',
			'Style',
			'Layout',
			'Div block',
			'Add to Favorites',
			'Loop',
			'Add to Favorites',
			'Size',
			'Size',
			'Size',
			'Posts',
			'Display Conditions',
		] );
		expect( panel.filter( ( entry ) => 'Layout' === entry.label ) ).toHaveLength( 1 );
	} );

	it( 'classifies kind and state', () => {
		// Act.
		const panel = collectScreenLabels().filter( ( entry ) => 'panel' === entry.region );
		const byLabel = ( label: string ) => panel.filter( ( entry ) => entry.label === label );

		// Assert.
		expect( byLabel( 'Edit Loop' )[ 0 ] ).toMatchObject( { kind: 'heading' } );
		expect( byLabel( 'General' )[ 0 ] ).toMatchObject( { kind: 'tab', selected: true } );
		expect( byLabel( 'Style' )[ 0 ] ).toMatchObject( { kind: 'tab', selected: false } );
		expect( byLabel( 'Layout' )[ 0 ] ).toMatchObject( { kind: 'section', expanded: true } );
		expect( byLabel( 'Display Conditions' )[ 0 ] ).toMatchObject( { kind: 'section', expanded: false } );
		expect( byLabel( 'Posts' )[ 0 ] ).toMatchObject( { kind: 'select', expanded: false } );
		expect( byLabel( 'Size' ).map( ( entry ) => entry.kind ) ).toEqual( [ 'control', 'input', 'control' ] );
		expect( byLabel( 'Loop' )[ 0 ] ).toMatchObject( { kind: 'button' } );
	} );

	it( 'numbers repeated labels within a region so each handle is unique', () => {
		// Act.
		const handles = collectScreenLabels().map( ( entry ) => entry.handle );

		// Assert.
		expect( handles ).toContain( 'panel:Add to Favorites#0' );
		expect( handles ).toContain( 'panel:Add to Favorites#1' );
		expect( handles ).toContain( 'panel:Size#2' );
		expect( new Set( handles ).size ).toBe( handles.length );
	} );

	it( 'labels an input by its associated label', () => {
		// Arrange.
		const input = document.getElementById( 'size' ) as HTMLInputElement;

		// Assert.
		expect( getElementLabel( input ) ).toBe( 'Size' );
	} );

	it( 'labels Structure panel rows by their element name', () => {
		// Arrange.
		document.body.innerHTML = `
			<div id="elementor-navigator">
				<div class="elementor-navigator__element">
					<div class="elementor-navigator__item" tabindex="0">
						<div class="elementor-navigator__element__list-toggle"><span class="elementor-screen-only">Show/hide inner elements</span></div>
						<div class="elementor-navigator__element__title"><span class="elementor-navigator__element__title__text">Div Block</span></div>
					</div>
				</div>
			</div>`;

		// Act.
		const handles = collectScreenLabels().map( ( entry ) => entry.handle );

		// Assert.
		expect( handles ).toContain( 'structure:Div Block#0' );
		expect( handles ).not.toContain( 'structure:Show/hide inner elements Div Block#0' );
	} );
} );
