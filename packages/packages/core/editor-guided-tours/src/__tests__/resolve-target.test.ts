import { getHighlightElement, parseHandle, resolveTarget } from '../resolve-target';
import { type ScreenLabelEntry, type ScreenRegionId } from '../screen-labels';

const entry = ( region: ScreenRegionId, label: string, index = 0 ): ScreenLabelEntry => ( {
	handle: `${ region }:${ label }#${ index }`,
	region,
	label,
	kind: 'button',
	element: Object.assign( document.createElement( 'button' ), { textContent: `${ region }/${ label }/${ index }` } ),
} );

const ENTRIES: ScreenLabelEntry[] = [
	entry( 'app-bar', 'Publish' ),
	entry( 'app-bar', 'Structure' ),
	entry( 'sidebar', 'Add Element' ),
	entry( 'panel', 'Size', 0 ),
	entry( 'panel', 'Size', 1 ),
	entry( 'panel', 'Items per page' ),
	entry( 'panel', 'Loop' ),
	entry( 'panel', 'Add variable' ),
	entry( 'panel', 'Variables' ),
	entry( 'structure', 'Loop' ),
];

const resolvedText = ( target: string ) => resolveTarget( target, ENTRIES )?.element.textContent;

describe( 'parseHandle', () => {
	it( 'parses region, label and index', () => {
		expect( parseHandle( 'panel:Items per page#0' ) ).toEqual( {
			region: 'panel',
			label: 'Items per page',
			index: 0,
		} );
		expect( parseHandle( 'panel:Size' ) ).toEqual( { region: 'panel', label: 'Size', index: null } );
	} );

	it( 'treats unknown prefixes as plain labels', () => {
		expect( parseHandle( 'Order by' ) ).toBeNull();
		expect( parseHandle( 'note: something' ) ).toBeNull();
	} );
} );

describe( 'resolveTarget', () => {
	it( 'resolves a handle to the entry at its index in its region', () => {
		expect( resolvedText( 'panel:Size#1' ) ).toBe( 'panel/Size/1' );
		expect( resolveTarget( 'panel:Size#1', ENTRIES )?.match ).toBe( 'handle' );
	} );

	it( 'falls back to the first entry of a handle whose index is gone', () => {
		expect( resolvedText( 'panel:Size#7' ) ).toBe( 'panel/Size/0' );
	} );

	it( 'prefers the handle region when the label exists elsewhere too', () => {
		expect( resolvedText( 'structure:Loop' ) ).toBe( 'structure/Loop/0' );
		expect( resolvedText( 'panel:Loop' ) ).toBe( 'panel/Loop/0' );
	} );

	it( 'keeps searching inside the handle region when its label match fails', () => {
		expect( resolvedText( 'structure:loop' ) ).toBe( 'structure/Loop/0' );
	} );

	it( 'never leaves the handle region for a label that only exists elsewhere', () => {
		expect( resolveTarget( 'panel:Publish#0', ENTRIES ) ).toBeNull();
		expect( resolvedText( 'Publish' ) ).toBe( 'app-bar/Publish/0' );
	} );

	it( 'matches a plain label exactly, then case-insensitively, then by substring', () => {
		expect( resolveTarget( 'Publish', ENTRIES ) ).toMatchObject( { match: 'exact' } );
		expect( resolveTarget( 'publish', ENTRIES ) ).toMatchObject( { match: 'case-insensitive' } );
		expect( resolveTarget( 'per page', ENTRIES ) ).toMatchObject( { match: 'contains' } );
		expect( resolvedText( 'per page' ) ).toBe( 'panel/Items per page/0' );
	} );

	it( 'ignores filler words the AI adds around a label, as a last resort', () => {
		expect( resolveTarget( 'Create variable', ENTRIES ) ).toMatchObject( { match: 'loose' } );
		expect( resolvedText( 'Create variable' ) ).toBe( 'panel/Add variable/0' );
		expect( resolvedText( 'panel:Create a new variable#0' ) ).toBe( 'panel/Add variable/0' );
		expect( resolvedText( 'Variables tab' ) ).toBe( 'panel/Variables/0' );
		expect( resolveTarget( 'Delete variable', ENTRIES ) ).toBeNull();
	} );

	it( 'returns the first visible match in reading order when several share a label', () => {
		expect( resolvedText( 'Loop' ) ).toBe( 'panel/Loop/0' );
		expect( resolvedText( 'Size' ) ).toBe( 'panel/Size/0' );
	} );

	it( 'returns null for empty or unknown targets', () => {
		expect( resolveTarget( '', ENTRIES ) ).toBeNull();
		expect( resolveTarget( '   ', ENTRIES ) ).toBeNull();
		expect( resolveTarget( 'Nothing like this', ENTRIES ) ).toBeNull();
	} );
} );

describe( 'getHighlightElement', () => {
	const byId = ( id: string ): HTMLElement => document.getElementById( id ) as HTMLElement;
	const sized = ( element: HTMLElement, height: number ) => {
		element.getBoundingClientRect = () =>
			( { height, width: 300, top: 0, left: 0, bottom: height, right: 300 } ) as DOMRect;

		return element;
	};

	afterEach( () => {
		document.body.innerHTML = '';
	} );

	it( 'climbs from a caption to the row that holds its field', () => {
		// Arrange.
		document.body.innerHTML = `
			<aside id="elementor-panel">
				<div id="section">
					<div id="row"><label id="caption">Font family</label><div role="combobox" id="field"></div></div>
					<div><label>Font weight</label><div role="combobox"></div></div>
				</div>
			</aside>`;
		sized( byId( 'row' ), 40 );
		sized( byId( 'section' ), 600 );
		const caption = byId( 'caption' );

		// Act.
		const highlight = getHighlightElement( {
			handle: 'panel:Font family#0',
			region: 'panel',
			label: 'Font family',
			kind: 'control',
			element: caption,
		} );

		// Assert.
		expect( highlight ).toBe( document.getElementById( 'row' ) );
	} );

	it( 'stops at the field row even while the group around it still measures small', () => {
		// Arrange: a popover mid-animation, where every box reports a tiny height.
		document.body.innerHTML = `
			<aside id="elementor-panel">
				<div id="stack">
					<div id="trigger-row"><div><label id="caption">Trigger</label></div><div><div role="combobox"></div><fieldset><legend><span>&#8203;</span></legend></fieldset></div></div>
					<div><div><label>Effect</label></div><div role="combobox"></div></div>
				</div>
			</aside>`;
		sized( byId( 'trigger-row' ), 12 );
		sized( byId( 'stack' ), 30 );

		// Act.
		const highlight = getHighlightElement( {
			handle: 'panel:Trigger#0',
			region: 'panel',
			label: 'Trigger',
			kind: 'control',
			element: byId( 'caption' ),
		} );

		// Assert.
		expect( highlight ).toBe( byId( 'trigger-row' ) );
	} );

	it( 'lights the whole panel for the heading in its header', () => {
		// Arrange.
		document.body.innerHTML = `
			<aside id="elementor-panel">
				<div id="paper">
					<header id="header"><button aria-label="Back"></button><h6 id="title">Variables</h6></header>
					<div id="body"><input placeholder="Search" /></div>
				</div>
			</aside>`;
		sized( byId( 'header' ), 47 );
		sized( byId( 'paper' ), 1000 );

		// Act.
		const highlight = getHighlightElement( {
			handle: 'panel:Variables#0',
			region: 'panel',
			label: 'Variables',
			kind: 'heading',
			element: byId( 'title' ),
		} );

		// Assert.
		expect( highlight ).toBe( byId( 'paper' ) );
	} );

	it( 'climbs from a section toggle to its header row and stops there', () => {
		// Arrange.
		document.body.innerHTML = `
			<aside id="elementor-panel">
				<div id="list">
					<div id="header"><span>Typography</span><button id="toggle" aria-expanded="false" aria-label="Typography section"></button></div>
					<div id="content" style="height:0"><label>Font family</label><input /></div>
				</div>
			</aside>`;
		sized( byId( 'header' ), 48 );
		sized( byId( 'list' ), 120 );

		// Act.
		const highlight = getHighlightElement( {
			handle: 'panel:Typography section#0',
			region: 'panel',
			label: 'Typography section',
			kind: 'section',
			element: byId( 'toggle' ),
		} );

		// Assert.
		expect( highlight ).toBe( document.getElementById( 'header' ) );
	} );

	it( 'leaves buttons, tabs and inputs as they are', () => {
		// Arrange.
		document.body.innerHTML =
			'<aside id="elementor-panel"><div id="tabs"><button role="tab" id="tab">Style</button></div></aside>';

		// Act.
		const highlight = getHighlightElement( {
			handle: 'panel:Style#0',
			region: 'panel',
			label: 'Style',
			kind: 'tab',
			element: byId( 'tab' ),
		} );

		// Assert.
		expect( highlight ).toBe( document.getElementById( 'tab' ) );
	} );

	it( 'returns both the control and the highlight from resolveTarget', () => {
		// Arrange.
		document.body.innerHTML =
			'<aside id="elementor-panel"><div id="row"><label id="caption">Classes</label><input id="input" /></div></aside>';
		sized( byId( 'row' ), 60 );
		const entries: ScreenLabelEntry[] = [
			{
				handle: 'panel:Classes#0',
				region: 'panel',
				label: 'Classes',
				kind: 'control',
				element: byId( 'caption' ),
			},
		];

		// Act.
		const resolved = resolveTarget( 'panel:Classes#0', entries );

		// Assert.
		expect( resolved?.element ).toBe( document.getElementById( 'caption' ) );
		expect( resolved?.highlight ).toBe( document.getElementById( 'row' ) );
	} );

	it( 'ignores substring matches for very short targets', () => {
		expect( resolveTarget( 'Si', ENTRIES ) ).toBeNull();
		expect( resolvedText( 'per page' ) ).toBe( 'panel/Items per page/0' );
	} );
} );
