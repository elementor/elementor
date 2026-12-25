import { GuidedTours } from 'elementor/modules/guided-tours/assets/js/guided-tours';
import { clickStepTarget, isEditorChromeElement } from 'elementor/modules/guided-tours/assets/js/editor-step-actions';

const CONFIG = {
	adminUrl: 'https://example.test/wp-admin/',
	ajax: { action: 'update', restartAction: 'restart', nonce: 'nonce', url: '/wp-admin/admin-ajax.php' },
	context: 'editor',
	i18n: { next: 'Next', progress: '%1$s of %2$s' },
	menuTours: [],
	progress: [],
	resumeStepId: '',
	screenId: 'elementor-editor',
	shouldInvite: '',
	tour: [],
};

const flush = () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

describe( 'generated tours', () => {
	let drivers;
	let driverConfig;
	let driverFactory;
	let request;

	const createTour = ( overrides = {} ) => ( {
		id: 'generated-1',
		intro: 'Welcome.',
		title: 'Loop',
		steps: [
			{ id: 's0', title: 'Insert', description: 'Adds a loop.', clickBeforeNext: true, resolveTarget: () => document.getElementById( 'loop' ) },
			{ id: 's1', title: 'Source', description: 'Pick.', resolveTarget: () => document.getElementById( 'source' ) },
		],
		...overrides,
	} );

	beforeEach( () => {
		drivers = [];
		driverFactory = jest.fn( ( config ) => {
			const instance = {
				config,
				destroy: jest.fn(),
				drive: jest.fn(),
				getConfig: jest.fn( ( key ) => ( 'steps' === key ? config.steps : undefined ) ),
				getState: jest.fn(),
				isActive: jest.fn( () => true ),
				moveNext: jest.fn(),
				movePrevious: jest.fn(),
				moveTo: jest.fn(),
			};
			driverConfig = config;
			drivers.push( instance );

			return instance;
		} );
		request = jest.fn().mockResolvedValue( {} );
		document.body.innerHTML = '<aside id="elementor-panel"><button id="loop">Loop</button></aside><main id="elementor-preview"><button id="canvas">Canvas</button></main>';
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback ) => setTimeout( callback, 0 ) );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	const start = ( tour = createTour() ) => {
		const guidedTours = new GuidedTours( CONFIG, driverFactory, request );
		guidedTours.init();
		const started = guidedTours.startGeneratedTour( tour );

		return { guidedTours, started };
	};

	it( 'drives an intro and every step, resolving targets lazily', async () => {
		// Act.
		const { started } = start();
		await flush();

		// Assert.
		expect( started ).toBe( true );
		expect( drivers[ 0 ].drive ).toHaveBeenCalledWith( 0 );
		expect( driverConfig.steps.map( ( step ) => step.data.id ) ).toEqual( [ 'generated-1-intro', 's0', 's1' ] );
		expect( driverConfig.steps[ 0 ].element ).toBeUndefined();
		expect( driverConfig.steps[ 0 ].popover ).toMatchObject( { title: 'Loop', description: 'Welcome.' } );
		expect( driverConfig.steps[ 1 ].element() ).toBe( document.getElementById( 'loop' ) );
		expect( driverConfig.steps[ 2 ].element() ).toBeNull();
	} );

	it( 'keeps steps whose target is not on screen yet', () => {
		// Act.
		start( createTour( { intro: undefined } ) );

		// Assert.
		expect( driverConfig.steps ).toHaveLength( 2 );
	} );

	it( 'never posts progress for a generated tour', async () => {
		// Arrange.
		const { guidedTours } = start();
		await flush();

		// Act.
		driverConfig.onHighlighted( null, driverConfig.steps[ 1 ] );
		driverConfig.onDestroyed( null, driverConfig.steps[ 1 ], { reason: 'close' } );
		await guidedTours.progressRequest;

		// Assert.
		expect( request ).not.toHaveBeenCalled();
	} );

	it( 'clicks the current target on next, waits for the next target, then moves', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( { intro: undefined } ) );
		const loop = document.getElementById( 'loop' );
		loop.addEventListener( 'click', () => {
			setTimeout( () => document.getElementById( 'elementor-panel' ).insertAdjacentHTML( 'beforeend', '<label id="source">Source</label>' ), 0 );
		} );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
		expect( drivers[ 0 ].moveNext ).not.toHaveBeenCalled();
		await guidedTours.pendingAction;
		await flush();

		// Assert.
		expect( document.getElementById( 'source' ) ).not.toBeNull();
		expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'jumps over steps whose target is still missing', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( {
			intro: undefined,
			steps: [
				{ id: 's0', title: 'A', description: 'a', resolveTarget: () => document.getElementById( 'loop' ) },
				{ id: 's1', title: 'B', description: 'b', resolveTarget: () => null },
				{ id: 's2', title: 'C', description: 'c', resolveTarget: () => document.getElementById( 'loop' ) },
				{ id: 's3', title: 'D', description: 'd', resolveTarget: () => null },
			],
		} ) );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
		await guidedTours.pendingAction;

		// Assert.
		expect( drivers[ 0 ].moveTo ).toHaveBeenCalledWith( 2 );
		expect( drivers[ 0 ].moveNext ).not.toHaveBeenCalled();

		// Act: nothing resolvable is left ahead.
		driverConfig.onNextClick( null, driverConfig.steps[ 2 ], { driver: drivers[ 0 ] } );
		await guidedTours.pendingAction;

		// Assert.
		expect( drivers[ 0 ].destroy ).toHaveBeenCalled();
	} );

	it( 'moves without clicking when the step has no clickBeforeNext', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( { intro: undefined } ) );
		const onClick = jest.fn();
		document.getElementById( 'loop' ).addEventListener( 'click', onClick );

		// Act.
		driverConfig.onPrevClick( null, driverConfig.steps[ 1 ], { driver: drivers[ 0 ] } );
		await guidedTours.pendingAction;

		// Assert.
		expect( onClick ).not.toHaveBeenCalled();
		expect( drivers[ 0 ].movePrevious ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'completes on done without a completion modal or restore', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( { intro: undefined } ) );
		drivers[ 0 ].getActiveStep = () => driverConfig.steps[ 1 ];

		// Act.
		driverConfig.onDoneClick();
		await flush();

		// Assert.
		expect( drivers[ 0 ].destroy ).toHaveBeenCalled();
		expect( request ).not.toHaveBeenCalled();
		expect( guidedTours.panelSnapshot ).toBeNull();
	} );

	it( 'refuses tours without resolvable steps or outside the editor', () => {
		expect( start( createTour( { steps: [], intro: undefined } ) ).started ).toBe( false );
		expect( start( createTour( { steps: [ { id: 'x', title: 'x', description: 'x' } ], intro: undefined } ) ).started ).toBe( false );

		const admin = new GuidedTours( { ...CONFIG, context: 'admin' }, driverFactory, request );
		admin.init();
		expect( admin.startGeneratedTour( createTour() ) ).toBe( false );
	} );
} );

describe( 'clickStepTarget', () => {
	beforeEach( () => {
		document.body.innerHTML = '<aside id="elementor-panel"><button id="loop">Loop</button></aside><main id="elementor-preview"><button id="canvas">Canvas</button></main>';
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback ) => setTimeout( callback, 0 ) );
	} );

	afterEach( () => jest.restoreAllMocks() );

	it( 'clicks editor chrome only', async () => {
		const onClick = jest.fn();
		document.getElementById( 'loop' ).addEventListener( 'click', onClick );
		document.getElementById( 'canvas' ).addEventListener( 'click', onClick );

		expect( await clickStepTarget( document.getElementById( 'loop' ) ) ).toBe( true );
		expect( await clickStepTarget( document.getElementById( 'canvas' ) ) ).toBe( false );
		expect( await clickStepTarget( null ) ).toBe( false );
		expect( await clickStepTarget( document.createElement( 'button' ) ) ).toBe( false );
		expect( onClick ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'tells preview elements from chrome', () => {
		expect( isEditorChromeElement( document.getElementById( 'loop' ) ) ).toBe( true );
		expect( isEditorChromeElement( document.getElementById( 'canvas' ) ) ).toBe( false );
	} );
} );

describe( 'saved tours', () => {
	const SPEC = {
		title: 'Loop',
		intro: 'Hi',
		steps: [ { target: 'panel:Loop#0', title: 'Insert', text: 'Adds.', clickBeforeNext: true } ],
	};

	let driverFactory;
	let request;
	let popover;

	const jsonResponse = ( payload ) => ( { json: () => Promise.resolve( payload ) } );

	beforeEach( () => {
		popover = { footer: document.createElement( 'div' ), progress: { textContent: '' }, nextButton: { textContent: '' } };
		driverFactory = jest.fn( ( config ) => ( {
			config,
			destroy: jest.fn(),
			drive: jest.fn(),
			getConfig: jest.fn( ( key ) => ( 'steps' === key ? config.steps : undefined ) ),
			getState: jest.fn( ( key ) => ( 'popover' === key ? popover : undefined ) ),
			isActive: jest.fn( () => true ),
			moveNext: jest.fn(),
			movePrevious: jest.fn(),
		} ) );
		request = jest.fn().mockResolvedValue( jsonResponse( { success: true } ) );
		document.body.innerHTML = '<aside id="elementor-panel"><button id="loop">Loop</button></aside>';
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		window.elementorV2 = { editorGuidedTours: { resolveTarget: ( target ) => ( 'panel:Loop#0' === target ? { element: document.getElementById( 'loop' ) } : null ) } };
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		delete window.elementorV2;
	} );

	const createConfig = ( savedTours = [] ) => ( {
		...CONFIG,
		ajax: { ...CONFIG.ajax, saveAction: 'save', deleteAction: 'delete' },
		i18n: { ...CONFIG.i18n, saveTour: 'Save tour', tourSaved: 'Saved' },
		savedTours,
	} );

	const startGenerated = ( guidedTours, id = 'generated-9' ) => guidedTours.startGeneratedTour( {
		id,
		title: SPEC.title,
		intro: SPEC.intro,
		spec: SPEC,
		steps: [ { id: 's0', title: 'Insert', description: 'Adds.', resolveTarget: () => document.getElementById( 'loop' ) } ],
	} );

	it( 'saves the last generated tour and announces the change', async () => {
		// Arrange.
		const saved = { id: 'generated-9', ...SPEC };
		request.mockResolvedValue( jsonResponse( { success: true, data: { tour: saved } } ) );
		const guidedTours = new GuidedTours( createConfig(), driverFactory, request );
		guidedTours.init();
		startGenerated( guidedTours );
		const listener = jest.fn();
		window.addEventListener( 'elementor/guided-tours/saved-tours-changed', listener );

		// Act.
		const result = await guidedTours.saveGeneratedTour( 'My loop tour' );
		window.removeEventListener( 'elementor/guided-tours/saved-tours-changed', listener );

		// Assert.
		const body = request.mock.calls[ 0 ][ 1 ].body;
		expect( body.get( 'action' ) ).toBe( 'save' );
		expect( JSON.parse( body.get( 'tour' ) ) ).toMatchObject( { id: 'generated-9', title: 'My loop tour', steps: SPEC.steps } );
		expect( result ).toEqual( saved );
		expect( guidedTours.getSavedTours() ).toEqual( [ saved ] );
		expect( listener ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'resolves null when nothing was generated', async () => {
		const guidedTours = new GuidedTours( createConfig(), driverFactory, request );

		expect( await guidedTours.saveGeneratedTour() ).toBeNull();
		expect( request ).not.toHaveBeenCalled();
	} );

	it( 'adds a Save tour button to generated tour popovers that saves on click', async () => {
		// Arrange.
		request.mockResolvedValue( jsonResponse( { success: true, data: { tour: { id: 'generated-9', ...SPEC } } } ) );
		const guidedTours = new GuidedTours( createConfig(), driverFactory, request );
		guidedTours.init();
		startGenerated( guidedTours );
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];

		// Act.
		driverConfig.onPopoverRender( popover, { state: { activeStep: driverConfig.steps[ 0 ] } } );
		const button = popover.footer.querySelector( '.elementor-guided-tour__save' );
		button.click();
		await flush();
		await flush();

		// Assert.
		expect( button.textContent ).toBe( 'Saved' );
		expect( button.disabled ).toBe( true );
		expect( guidedTours.isSavedTour( 'generated-9' ) ).toBe( true );
	} );

	it( 'deletes a saved tour', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( createConfig( [ { id: 'generated-1', ...SPEC } ] ), driverFactory, request );

		// Act.
		const deleted = await guidedTours.deleteSavedTour( 'generated-1' );

		// Assert.
		expect( deleted ).toBe( true );
		expect( request.mock.calls[ 0 ][ 1 ].body.get( 'tourId' ) ).toBe( 'generated-1' );
		expect( guidedTours.getSavedTours() ).toEqual( [] );
		expect( await guidedTours.deleteSavedTour( 'unknown' ) ).toBe( false );
	} );

	it( 'replays a saved tour from the start event, resolving targets by label', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( createConfig( [ { id: 'generated-1', ...SPEC } ] ), driverFactory, request );
		guidedTours.init();

		// Act.
		window.dispatchEvent( new CustomEvent( 'elementor/guided-tours/start', { detail: { tourId: 'generated-1' } } ) );
		await flush();

		// Assert.
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];
		expect( driverConfig.steps.map( ( step ) => step.data.id ) ).toEqual( [ 'generated-1-intro', 'generated-1-step-0' ] );
		expect( driverConfig.steps[ 1 ].element() ).toBe( document.getElementById( 'loop' ) );
		expect( guidedTours.getTourStepById( 'generated-1-step-0' ).clickBeforeNext ).toBe( true );
	} );
} );
