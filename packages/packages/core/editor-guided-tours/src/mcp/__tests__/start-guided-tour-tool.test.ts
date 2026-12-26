import type * as EditorMcp from '@elementor/editor-mcp';

import { CURTAIN_ID, forgetWalk } from '../../walk-state';
import { GUIDED_TOURS_MCP_NAMESPACE } from '../index';
import { initScreenLabelsTool, type ScreenLabelsResult } from '../screen-labels-tool';
import { initStartGuidedTourTool, type StartGuidedTourResult } from '../start-guided-tour-tool';

const { getMCPByDomain } = jest.requireActual< typeof EditorMcp >( '@elementor/editor-mcp' );

type Handler = ( args: Record< string, unknown > ) => unknown;

const captureHandler = ( init: ( reg: EditorMcp.MCPRegistryEntry ) => void ): Handler => {
	let handler: Handler | null = null;
	const reg = {
		addTool: jest.fn( ( opts: { handler: Handler } ) => {
			handler = opts.handler;
		} ),
		resource: jest.fn(),
		setMCPDescription: jest.fn(),
		sendResourceUpdated: jest.fn(),
		waitForReady: jest.fn(),
	};

	init( reg as unknown as EditorMcp.MCPRegistryEntry );

	return ( args ) => {
		if ( ! handler ) {
			throw new Error( 'addTool was not called' );
		}

		return handler( args );
	};
};

const EDITOR_HTML = `
<div id="elementor-editor-wrapper-v2">
	<header class="MuiAppBar-root"><button>Publish</button></header>
</div>
<aside id="elementor-panel">
	<button>Loop</button>
	<label>Items per page</label>
	<button aria-expanded="false" aria-controls="interactive-cards">Interactive</button>
	<div id="interactive-cards"></div>
</aside>
<main id="elementor-preview"><button>Canvas</button></main>
<aside aria-label="Angie"><button>Ask AI</button></aside>
`;

// Steps that always resolve, so a short test case still meets the tour's minimum length.
const FILLER = [
	{ target: 'panel:Items per page#0', title: 'Items', text: 'How many.' },
	{ target: 'panel:Loop#0', title: 'Loop', text: 'The card.' },
];

const walkPast = async ( label: string ) => {
	const control = document.createElement( 'button' );

	control.textContent = label;
	document.querySelector( '#elementor-panel' )?.appendChild( control );
	await captureHandler( initScreenLabelsTool )( {} );
	control.remove();
};

describe( 'guided tours MCP', () => {
	let startGeneratedTour: jest.Mock;

	beforeEach( () => {
		document.body.innerHTML = EDITOR_HTML;
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockImplementation( function ( this: Element ) {
			const isAiPanel = 'ASIDE' === this.tagName && 'Angie' === this.getAttribute( 'aria-label' );
			const left = isAiPanel ? window.innerWidth - 400 : 0;
			const width = isAiPanel ? 400 : 10;

			return {
				width,
				height: 10,
				top: 0,
				left,
				right: left + width,
				bottom: 10,
				x: left,
				y: 0,
				toJSON: () => ( {} ),
			};
		} );
		startGeneratedTour = jest.fn().mockReturnValue( true );
		window.elementorGuidedTours = { startGeneratedTour };
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		forgetWalk();
		delete window.elementorGuidedTours;
	} );

	it( 'has a namespace the MCP registry accepts', async () => {
		expect( () => getMCPByDomain( GUIDED_TOURS_MCP_NAMESPACE ) ).not.toThrow();
	} );

	describe( 'screen-labels', () => {
		it( 'returns the visible chrome grouped by region without elements', async () => {
			// Act.
			const result = ( await captureHandler( initScreenLabelsTool )( {} ) ) as ScreenLabelsResult;

			// Assert.
			expect( result.success ).toBe( true );
			expect( result.count ).toBe( 4 );
			expect( result.regions.map( ( group ) => group.region ) ).toEqual( [ 'app-bar', 'panel' ] );
			expect( result.regions[ 1 ].items ).toEqual( [
				{ handle: 'panel:Loop#0', region: 'panel', label: 'Loop', kind: 'button' },
				{ handle: 'panel:Items per page#0', region: 'panel', label: 'Items per page', kind: 'control' },
				{
					handle: 'panel:Interactive#0',
					region: 'panel',
					label: 'Interactive',
					kind: 'section',
					expanded: false,
				},
			] );
			expect( JSON.stringify( result ) ).not.toContain( 'Canvas' );
		} );

		it( 'clicks the control passed as open and reports the labels it revealed', async () => {
			// Arrange: a button that reveals a control when clicked.
			const panel = document.getElementById( 'elementor-panel' ) as HTMLElement;
			const opener = document.createElement( 'button' );
			opener.textContent = 'Site content';
			opener.addEventListener( 'click', () => {
				panel.insertAdjacentHTML( 'beforeend', '<button>Add new</button>' );
			} );
			panel.appendChild( opener );

			// Act.
			const result = ( await captureHandler( initScreenLabelsTool )( {
				open: 'panel:Site content#0',
			} ) ) as ScreenLabelsResult;

			// Assert.
			expect( result.success ).toBe( true );
			expect( result.revealed ).toEqual( [ 'panel:Add new#0' ] );
			expect( result.message ).toContain( 'Opened "Site content"' );
		} );

		it( 'puts the editor back as it was before the walk when a tour is prepared', async () => {
			// Arrange: a tab bar where Elements is selected, and a menu button that opens a popover.
			const panel = document.getElementById( 'elementor-panel' ) as HTMLElement;
			panel.insertAdjacentHTML(
				'beforeend',
				'<div role="tablist"><button role="tab" aria-selected="true">Elements</button><button role="tab" aria-selected="false">Site content</button></div>'
			);
			const tabs = Array.from( panel.querySelectorAll< HTMLButtonElement >( '[role="tab"]' ) );
			const select = ( which: number ) =>
				tabs.forEach( ( tab, index ) => tab.setAttribute( 'aria-selected', String( index === which ) ) );
			tabs[ 0 ].addEventListener( 'click', () => select( 0 ) );
			tabs[ 1 ].addEventListener( 'click', () => {
				select( 1 );

				if ( ! document.getElementById( 'add-new' ) ) {
					panel.insertAdjacentHTML( 'beforeend', '<button id="add-new">Add new</button>' );
				}
			} );

			// Act: the walk switches tabs, then a tour is prepared.
			await captureHandler( initScreenLabelsTool )( { open: 'panel:Site content#0' } );
			expect( tabs[ 1 ] ).toHaveAttribute( 'aria-selected', 'true' );
			expect( document.getElementById( CURTAIN_ID )?.textContent ).toContain( 'Preparing your tour…' );
			expect( document.getElementById( CURTAIN_ID )?.style.right ).toBe( '400px' );
			expect( document.getElementById( CURTAIN_ID )?.style.top ).toBe( '10px' );
			const result = ( await captureHandler( initStartGuidedTourTool )( {
				steps: [
					{ target: 'panel:Site content#0', title: 'Site content', text: 'Open it.', clickBeforeNext: true },
					{ target: 'panel:Add new#0', title: 'Add new', text: 'Appears in Site content.' },
					...FILLER,
				],
			} ) ) as StartGuidedTourResult;

			// Assert: the step behind the click remembers what revealed its target.
			expect( result.success ).toBe( true );
			expect( startGeneratedTour.mock.calls[ 0 ][ 0 ].steps[ 1 ] ).toMatchObject( {
				target: 'panel:Add new#0',
				opener: 'panel:Site content#0',
			} );
			expect( tabs[ 0 ] ).toHaveAttribute( 'aria-selected', 'true' );
			expect( result.message ).toContain( 'closed again' );
			expect( result.message ).toContain( 'asking again once it is on the page' );
			expect( document.getElementById( CURTAIN_ID ) ).toBeNull();
		} );

		it( 'undoes page changes the walk made when a tour is prepared', async () => {
			// Arrange: a button that adds an item to the page and records it in the undo history.
			const panel = document.getElementById( 'elementor-panel' ) as HTMLElement;
			panel.insertAdjacentHTML(
				'beforeend',
				'<button id="create-interaction">Create an interaction</button><div id="interactions"></div>'
			);
			const history = { items: [] as { get: ( key: string ) => string }[] };
			const historyManager = {
				items: {
					get length() {
						return history.items.length;
					},
					at: ( index: number ) => history.items[ index ],
				},
			};
			const undo = jest.fn( () => {
				const done = history.items.find( ( item ) => 'not_applied' === item.get( 'status' ) );

				if ( done ) {
					( done as unknown as { status: string } ).status = 'applied';
					( document.getElementById( 'interactions' ) as HTMLElement ).innerHTML = '';
				}
			} );
			const item = ( status: string ) => {
				const model = { status, get: ( key: string ) => ( 'status' === key ? model.status : '' ) };

				return model;
			};
			history.items.push( item( 'not_applied' ) );
			( window as unknown as { elementor: unknown } ).elementor = {
				documents: { getCurrent: () => ( { history: historyManager } ) },
			};
			( window as unknown as { $e: unknown } ).$e = { run: undo };
			document.getElementById( 'create-interaction' )?.addEventListener( 'click', () => {
				history.items.unshift( item( 'not_applied' ) );
				( document.getElementById( 'interactions' ) as HTMLElement ).innerHTML = '<button>Fade In</button>';
			} );

			// Act: the walk clicks the creating button, then a tour is prepared.
			const opened = ( await captureHandler( initScreenLabelsTool )( {
				open: 'panel:Create an interaction#0',
			} ) ) as ScreenLabelsResult;
			const result = ( await captureHandler( initStartGuidedTourTool )( {
				steps: [
					{
						target: 'panel:Create an interaction#0',
						title: 'Create',
						text: 'Press Next.',
						clickBeforeNext: true,
					},
					{ target: 'panel:Fade In#0', title: 'The new interaction', text: 'Open it.' },
					...FILLER,
				],
			} ) ) as StartGuidedTourResult;

			// Assert: the walk reported the change, the undo ran once, and the page is as it was.
			expect( opened.message ).toContain( 'changed the page' );
			expect( result.success ).toBe( true );
			expect( undo ).toHaveBeenCalledTimes( 1 );
			expect( undo ).toHaveBeenCalledWith( 'document/history/undo' );
			expect( document.getElementById( 'interactions' )?.textContent ).toBe( '' );

			delete ( window as unknown as { elementor?: unknown } ).elementor;
			delete ( window as unknown as { $e?: unknown } ).$e;
		} );

		it( 'never clicks Publish through open', async () => {
			// Arrange.
			const onClick = jest.fn();
			document.querySelector( 'header button' )?.addEventListener( 'click', onClick );

			// Act.
			const result = ( await captureHandler( initScreenLabelsTool )( {
				open: 'app-bar:Publish#0',
			} ) ) as ScreenLabelsResult;

			// Assert.
			expect( result.success ).toBe( false );
			expect( onClick ).not.toHaveBeenCalled();
		} );

		it( 'limits the scan to the requested regions', async () => {
			// Act.
			const result = ( await captureHandler( initScreenLabelsTool )( {
				regions: [ 'panel' ],
			} ) ) as ScreenLabelsResult;

			// Assert.
			expect( result.regions.map( ( group ) => group.region ) ).toEqual( [ 'panel' ] );
			expect( result.count ).toBe( 3 );
		} );
	} );

	describe( 'start-guided-tour', () => {
		const start = ( args: Record< string, unknown > ) =>
			captureHandler( initStartGuidedTourTool )( args ) as Promise< StartGuidedTourResult >;

		const steps = [
			{ target: 'panel:Loop#0', title: 'Insert', text: 'Adds a loop.', clickBeforeNext: true },
			{ target: 'Source', title: 'Source', text: 'Appears after the insert.' },
			{ target: 'Items per page', title: 'Count', text: 'How many.' },
		];

		it( 'keeps a step whose target the walk revealed even without a click step before it', async () => {
			// Arrange: "Source" appears only while the Loop card's section is open; the walk opened it.
			const panel = document.getElementById( 'elementor-panel' ) as HTMLElement;
			panel.insertAdjacentHTML(
				'beforeend',
				'<button aria-expanded="false" aria-controls="query-body">Query</button>'
			);
			const query = panel.lastElementChild as HTMLButtonElement;
			query.addEventListener( 'click', () => {
				const open = 'true' !== query.getAttribute( 'aria-expanded' );

				query.setAttribute( 'aria-expanded', String( open ) );
				document.getElementById( 'query-body' )?.remove();

				if ( open ) {
					query.insertAdjacentHTML( 'afterend', '<div id="query-body"><label>Source</label></div>' );
				}
			} );
			await captureHandler( initScreenLabelsTool )( { open: 'panel:Query#0' } );

			// Act: start restores the walk (Query closes), so Source is off screen when the tour is planned.
			const result = await start( {
				title: 'Loop',
				intro: 'Hi',
				steps: [
					{ target: 'panel:Items per page#0', title: 'Items', text: 'How many.' },
					{ target: 'Source', title: 'Source', text: 'Inside Query.' },
					{ target: 'panel:Loop#0', title: 'Loop', text: 'The card.' },
				],
			} );

			// Assert.
			expect( result ).toMatchObject( { success: true, skipped: [] } );
			expect( result.deferred ).toEqual( [ { index: 1, target: 'Source' } ] );
			expect( startGeneratedTour.mock.calls[ 0 ][ 0 ].steps[ 1 ].opener ).toBe( 'panel:Query#0' );
		} );

		it( 'refuses a step behind a click whose target the walk never saw', async () => {
			// Act.
			const result = await start( { title: 'Loop', intro: 'Hi', steps } );

			// Assert.
			expect( result ).toMatchObject( { success: false, ready: false } );
			expect( result.skipped.map( ( step ) => step.target ) ).toEqual( [ 'Source' ] );
			expect( result.errors[ 0 ] ).toContain( 'screen-labels never listed it' );
			expect( startGeneratedTour ).not.toHaveBeenCalled();
		} );

		it( 'hands resolvable steps to the runner and resolves targets at run time', async () => {
			// Arrange: the walk saw "Source" behind the insert.
			await walkPast( 'Source' );

			// Act.
			const result = await start( { title: 'Loop', intro: 'Hi', steps } );

			// Assert.
			expect( result ).toMatchObject( { success: true, ready: true, stepCount: 3, skipped: [], errors: [] } );
			expect( result.deferred ).toEqual( [ { index: 1, target: 'Source' } ] );

			const tour = startGeneratedTour.mock.calls[ 0 ][ 0 ];
			expect( tour ).toMatchObject( { title: 'Loop', intro: 'Hi' } );
			expect( tour.steps.map( ( step: { clickBeforeNext: boolean } ) => step.clickBeforeNext ) ).toEqual( [
				true,
				false,
				false,
			] );
			expect( tour.steps[ 0 ].resolveTarget() ).toBe( document.querySelector( '#elementor-panel button' ) );
			expect( tour.steps[ 1 ].resolveTarget() ).toBeNull();

			// Arrange: the click revealed the control.
			document.getElementById( 'elementor-panel' )?.insertAdjacentHTML( 'beforeend', '<label>Source</label>' );

			// Assert.
			expect( tour.steps[ 1 ].resolveTarget()?.textContent ).toBe( 'Source' );
		} );

		it( 'does not start a tour around a step whose target is not on screen, and names close labels', async () => {
			// Act.
			const result = await start( {
				steps: [
					{ target: 'Loop query settings', title: 'Ghost', text: 'Nothing matches.' },
					{ target: 'Publish', title: 'Publish', text: 'Saves.' },
					...FILLER,
				],
			} );

			// Assert.
			expect( result ).toMatchObject( { success: false, ready: false, stepCount: 0 } );
			expect( result.skipped ).toEqual( [
				expect.objectContaining( { index: 0, target: 'Loop query settings' } ),
			] );
			expect( result.message ).toContain( 'Not started' );
			expect( result.message ).toContain( 'clickBeforeNext' );
			expect( result.errors[ 0 ] ).toContain( 'Step 1 (Loop query settings)' );
			expect( result.errors[ 0 ] ).toContain( 'Close labels on screen: panel:Loop#0' );
			expect( result.errors[ 0 ] ).toContain( 'Collapsed sections that may hold it: panel:Interactive#0' );
			expect( startGeneratedTour ).not.toHaveBeenCalled();
		} );

		it( 'does not start when nothing resolves', async () => {
			// Act.
			const result = await start( {
				steps: [ { target: 'Not here', title: 'Ghost', text: 'Nothing.' }, ...FILLER ],
			} );

			// Assert.
			expect( result ).toMatchObject( { success: false, ready: false, stepCount: 0 } );
			expect( startGeneratedTour ).not.toHaveBeenCalled();
		} );

		it( 'reports validation errors without touching the runner', async () => {
			// Act.
			const result = await start( { steps: [ { target: 'Publish', title: '', text: 'x' }, ...FILLER ] } );

			// Assert.
			expect( result.success ).toBe( false );
			expect( result.errors ).toEqual( [ 'Step 1: title is required.' ] );
			expect( startGeneratedTour ).not.toHaveBeenCalled();
		} );

		it( 'strips HTML before handing text to the runner', async () => {
			// Act.
			await start( {
				steps: [
					{ target: 'Publish', title: '<b>Publish</b>', text: 'Click <img onerror=x> here' },
					...FILLER,
				],
			} );

			// Assert.
			expect( startGeneratedTour.mock.calls[ 0 ][ 0 ].steps[ 0 ] ).toMatchObject( {
				title: 'Publish',
				description: 'Click here',
			} );
		} );

		it( 'fails cleanly when the runner is not loaded', async () => {
			// Arrange.
			delete window.elementorGuidedTours;

			// Act.
			const result = await start( { steps } );

			// Assert.
			expect( result ).toMatchObject( { success: false, ready: false } );
			expect( result.message ).toContain( 'runner' );
		} );
	} );

	it( 'prefers the Start tour prompt when the runner offers one', async () => {
		// Arrange.
		const offerGeneratedTour = jest.fn().mockReturnValue( true );
		window.elementorGuidedTours = { startGeneratedTour, offerGeneratedTour };

		// Act.
		const result = ( await captureHandler( initStartGuidedTourTool )( {
			steps: [ { target: 'app-bar:Publish#0', title: 'Publish', text: 'Saves.' }, ...FILLER ],
		} ) ) as StartGuidedTourResult;

		// Assert.
		expect( result ).toMatchObject( { success: true, ready: true } );
		expect( result.message ).toContain( 'Start tour' );
		expect( offerGeneratedTour ).toHaveBeenCalledTimes( 1 );
		expect( startGeneratedTour ).not.toHaveBeenCalled();
		const step = offerGeneratedTour.mock.calls[ 0 ][ 0 ].steps[ 0 ];
		expect( step.resolveTarget() ).toBe( step.resolveClickTarget() );
	} );

	it( 'refuses a classes tour while no global class exists', async () => {
		// Arrange.
		( window as unknown as { elementorV2?: unknown } ).elementorV2 = {
			store: { __getState: () => ( { globalClasses: { data: { items: {} } } } ) },
		};

		// Act.
		const result = ( await captureHandler( initStartGuidedTourTool )( {
			title: 'Global classes',
			steps: [ { target: 'app-bar:Publish#0', title: 'Publish', text: 'Saves.' }, ...FILLER ],
		} ) ) as StartGuidedTourResult;
		delete ( window as unknown as { elementorV2?: unknown } ).elementorV2;

		// Assert.
		expect( result.success ).toBe( false );
		expect( result.errors[ 0 ] ).toContain( 'manage-classes' );
		expect( startGeneratedTour ).not.toHaveBeenCalled();
	} );

	it( 'drops clickBeforeNext on Publish and says so', async () => {
		// Act.
		const result = ( await captureHandler( initStartGuidedTourTool )( {
			steps: [
				{ target: 'panel:Loop#0', title: 'Insert', text: 'Adds it.', clickBeforeNext: true },
				{ target: 'app-bar:Publish#0', title: 'Publish', text: 'Go live.', clickBeforeNext: true },
				...FILLER,
			],
		} ) ) as StartGuidedTourResult;

		// Assert.
		expect( result ).toMatchObject( { success: true, stepCount: 4 } );
		expect( result.message ).toContain( 'clickBeforeNext was dropped for app-bar:Publish#0' );
		expect( startGeneratedTour.mock.calls[ 0 ][ 0 ].steps[ 0 ].clickBeforeNext ).toBe( true );
		expect( startGeneratedTour.mock.calls[ 0 ][ 0 ].steps[ 1 ].clickBeforeNext ).toBe( false );
	} );

	it( 'passes rightClickBeforeNext through and keeps the step that follows it', async () => {
		// Arrange: the walk saw the context menu entry.
		await walkPast( 'Create component' );

		// Act.
		const result = ( await captureHandler( initStartGuidedTourTool )( {
			steps: [
				{
					target: 'app-bar:Publish#0',
					title: 'Container',
					text: 'Right-click it.',
					rightClickBeforeNext: true,
				},
				{ target: 'Create component', title: 'Create', text: 'Pick this.' },
				...FILLER,
			],
		} ) ) as StartGuidedTourResult;

		// Assert.
		expect( result ).toMatchObject( { success: true, stepCount: 4, skipped: [] } );
		expect( startGeneratedTour.mock.calls[ 0 ][ 0 ].steps[ 0 ].rightClickBeforeNext ).toBe( true );
	} );

	it( 'refuses a components tour while no component exists', async () => {
		// Arrange.
		( window as unknown as { elementorV2?: unknown } ).elementorV2 = {
			store: { __getState: () => ( { components: { data: [] } } ) },
		};

		// Act.
		const result = ( await captureHandler( initStartGuidedTourTool )( {
			title: 'Create a component',
			steps: [ { target: 'app-bar:Publish#0', title: 'Publish', text: 'Saves.' }, ...FILLER ],
		} ) ) as StartGuidedTourResult;
		delete ( window as unknown as { elementorV2?: unknown } ).elementorV2;

		// Assert.
		expect( result.success ).toBe( false );
		expect( result.errors[ 0 ] ).toContain( 'manage-component' );
	} );
} );
