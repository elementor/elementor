import { GuidedTours } from 'elementor/modules/guided-tours/assets/js/guided-tours';
import {
	captureEditorPanelState,
	restoreEditorPanelState,
	runStepAction,
} from 'elementor/modules/guided-tours/assets/js/editor-step-actions';

jest.mock( 'elementor/modules/guided-tours/assets/js/editor-step-actions', () => ( {
	captureEditorPanelState: jest.fn(),
	restoreEditorPanelState: jest.fn(),
	runStepAction: jest.fn(),
} ) );

const TOUR = {
	id: 'admin-navigation',
	version: 2,
	steps: [
		{
			id: 'settings-menu',
			screen: 'dashboard',
			selector: '#menu-settings',
			title: 'Settings',
			description: 'All your site settings live here.',
			side: 'right',
			next_url: 'options-general.php',
		},
		{
			id: 'reading-tab',
			screen: 'options-general',
			selector: '#menu-settings .wp-submenu a',
			title: 'Reading',
			description: 'Each settings area has its own tab.',
			side: 'right',
			next_url: 'options-reading.php',
		},
		{
			id: 'homepage-display',
			screen: 'options-reading',
			selector: '#front-static-pages',
			title: 'Homepage',
			description: 'Choose what visitors see first.',
			side: 'bottom',
		},
		{
			id: 'save-changes',
			screen: 'options-reading',
			selector: '#submit',
			title: 'Save',
			description: 'Do not forget to save your changes.',
			side: 'top',
		},
	],
};

const CONFIG = {
	adminUrl: 'https://example.test/wp-admin/',
	ajax: {
		action: 'elementor_guided_tours_update_progress',
		nonce: 'nonce',
		url: '/wp-admin/admin-ajax.php',
	},
	i18n: {
		next: 'Next',
		progress: '%1$s of %2$s',
	},
	screenId: 'dashboard',
	progress: {},
	resumeStepId: 'settings-menu',
	tour: TOUR,
};

describe( 'GuidedTours', () => {
	let driver;
	let driverConfig;
	let driverFactory;
	let request;

	beforeEach( () => {
		driver = {
			destroy: jest.fn(),
			drive: jest.fn(),
			getState: jest.fn(),
			getConfig: jest.fn(),
			highlight: jest.fn(),
		};
		driverFactory = jest.fn( ( config ) => {
			driverConfig = config;
			driver.getConfig.mockImplementation( ( key ) => ( 'steps' === key ? config.steps : undefined ) );
			driver.getState.mockImplementation( ( key ) => ( 'activeIndex' === key ? 0 : undefined ) );
			return driver;
		} );
		request = jest.fn().mockResolvedValue( {} );
		document.documentElement.dir = 'ltr';
		delete window.location;
		window.location = { assign: jest.fn() };
	} );

	it( 'resumes from the stored step on the matching screen', () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			screenId: 'options-reading',
			resumeStepId: 'save-changes',
			progress: {
				status: 'in_progress',
				step_id: 'save-changes',
				version: 2,
			},
		}, driverFactory, request );

		// Act.
		guidedTours.init();

		// Assert.
		expect( driver.drive ).toHaveBeenCalledWith( 1 );
	} );

	it( 'resumes the next screen step when progress was saved on the previous screen', () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			screenId: 'options-general',
			resumeStepId: 'reading-tab',
			progress: {
				status: 'in_progress',
				step_id: 'settings-menu',
				version: 2,
			},
		}, driverFactory, request );

		// Act.
		guidedTours.init();

		// Assert.
		expect( driver.drive ).toHaveBeenCalledWith( 0 );
	} );

	it( 'resumes the stored step on a screen that none of the steps declare', () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			screenId: 'plugins',
			resumeStepId: 'reading-tab',
			progress: {
				status: 'in_progress',
				step_id: 'reading-tab',
				version: 2,
			},
		}, driverFactory, request );

		// Act.
		guidedTours.init();

		// Assert.
		expect( driver.drive ).toHaveBeenCalledWith( 0 );
	} );

	it( 'does not start when the resume step target is missing from the page', () => {
		// Arrange.
		document.body.innerHTML = '';
		const guidedTours = new GuidedTours( {
			...CONFIG,
			context: 'admin',
			resumeStepId: 'homepage-display',
			progress: {
				status: 'in_progress',
				step_id: 'homepage-display',
				version: 2,
			},
		}, driverFactory, request );

		// Act.
		guidedTours.init();

		// Assert.
		expect( driverFactory ).not.toHaveBeenCalled();
	} );

	it( 'navigates with the last page step url when the only available step is not the last of the page', async () => {
		// Arrange.
		document.body.innerHTML = '<div id="menu-settings"></div>';
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		const guidedTours = new GuidedTours( {
			...CONFIG,
			context: 'admin',
			resumeStepId: 'first',
			progress: {
				status: 'in_progress',
				step_id: 'first',
				version: 2,
			},
			tour: {
				...TOUR,
				steps: [
					{ ...TOUR.steps[ 2 ], id: 'first', selector: '#menu-settings', next_url: undefined },
					{ ...TOUR.steps[ 3 ], id: 'second', selector: '#missing', next_url: 'options-general.php' },
					{ ...TOUR.steps[ 0 ], id: 'third' },
				],
			},
		}, driverFactory, request );
		guidedTours.init();

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: { hasNextStep: () => false, moveNext: jest.fn() } } );
		await guidedTours.progressRequest;

		// Assert.
		expect( request.mock.calls[ 0 ][ 1 ].body.get( 'stepId' ) ).toBe( 'third' );
		expect( window.location.assign ).toHaveBeenCalledWith( 'https://example.test/wp-admin/options-general.php' );
		Element.prototype.getBoundingClientRect.mockRestore();
	} );

	it( 'does not start a dismissed tour', () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			progress: {
				status: 'dismissed',
				step_id: 'settings-menu',
				version: 2,
			},
		}, driverFactory, request );

		// Act.
		guidedTours.init();

		// Assert.
		expect( driverFactory ).not.toHaveBeenCalled();
	} );

	it( 'does not start a completed tour', () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			progress: {
				status: 'completed',
				step_id: 'save-changes',
				version: 2,
			},
		}, driverFactory, request );

		// Act.
		guidedTours.init();

		// Assert.
		expect( driverFactory ).not.toHaveBeenCalled();
	} );

	it( 'mirrors horizontal popover placement in RTL', () => {
		// Arrange.
		document.documentElement.dir = 'rtl';
		const guidedTours = new GuidedTours( CONFIG, driverFactory, request );

		// Act.
		guidedTours.init();

		// Assert.
		expect( driverConfig.steps[ 0 ].popover.side ).toBe( 'left' );
	} );

	it( 'navigates on done click when a single-screen step is not the tour last', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			screenId: 'options-general',
			resumeStepId: 'reading-tab',
			progress: {
				status: 'in_progress',
				step_id: 'reading-tab',
				version: 2,
			},
		}, driverFactory, request );
		guidedTours.init();

		// Act.
		driverConfig.onDoneClick();
		await guidedTours.progressRequest;

		// Assert.
		const body = request.mock.calls[ 0 ][ 1 ].body;
		expect( body.get( 'stepId' ) ).toBe( 'homepage-display' );
		expect( window.location.assign ).toHaveBeenCalledWith(
			'https://example.test/wp-admin/options-reading.php',
		);
	} );

	it( 'stores the next step and navigates when next_url is used', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( CONFIG, driverFactory, request );
		guidedTours.init();

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver } );
		await guidedTours.progressRequest;

		// Assert.
		const body = request.mock.calls[ 0 ][ 1 ].body;
		expect( body.get( 'stepId' ) ).toBe( 'reading-tab' );
		expect( window.location.assign ).toHaveBeenCalledWith(
			'https://example.test/wp-admin/options-general.php',
		);
	} );

	it( 'does not navigate before cross-screen progress is saved', async () => {
		// Arrange.
		let resolveRequest;
		request.mockImplementationOnce( () => new Promise( ( resolve ) => {
			resolveRequest = resolve;
		} ) );
		const guidedTours = new GuidedTours( CONFIG, driverFactory, request );
		guidedTours.init();

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver } );
		await Promise.resolve();

		// Assert.
		expect( window.location.assign ).not.toHaveBeenCalled();

		// Act.
		resolveRequest( {} );
		await guidedTours.progressRequest;

		// Assert.
		expect( window.location.assign ).toHaveBeenCalledWith(
			'https://example.test/wp-admin/options-general.php',
		);
	} );

	it( 'navigates back to the previous screen step on previous click', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			screenId: 'options-reading',
			resumeStepId: 'homepage-display',
			progress: {
				status: 'in_progress',
				step_id: 'homepage-display',
				version: 2,
			},
		}, driverFactory, request );
		guidedTours.init();
		driver.hasPreviousStep = jest.fn().mockReturnValue( false );

		// Act.
		driverConfig.onPrevClick( null, driverConfig.steps[ 0 ], { driver } );
		await guidedTours.progressRequest;

		// Assert.
		expect( driverConfig.steps[ 0 ].popover.disableButtons ).toEqual( [] );
		expect( request.mock.calls[ 0 ][ 1 ].body.get( 'stepId' ) ).toBe( 'reading-tab' );
		expect( window.location.assign ).toHaveBeenCalledWith(
			'https://example.test/wp-admin/options-general.php',
		);
	} );

	it( 'navigates back to the first screen using the previous step url', async () => {
		// Arrange.
		const tour = {
			...TOUR,
			steps: [
				{ ...TOUR.steps[ 0 ], url: 'index.php' },
				TOUR.steps[ 1 ],
			],
		};
		const guidedTours = new GuidedTours( {
			...CONFIG,
			screenId: 'options-general',
			resumeStepId: 'reading-tab',
			progress: {
				status: 'in_progress',
				step_id: 'reading-tab',
				version: 2,
			},
			tour,
		}, driverFactory, request );
		guidedTours.init();
		driver.hasPreviousStep = jest.fn().mockReturnValue( false );

		// Act.
		driverConfig.onPrevClick( null, driverConfig.steps[ 0 ], { driver } );
		await guidedTours.progressRequest;

		// Assert.
		expect( driverConfig.steps[ 0 ].popover.disableButtons ).toEqual( [] );
		expect( request.mock.calls[ 0 ][ 1 ].body.get( 'stepId' ) ).toBe( 'settings-menu' );
		expect( window.location.assign ).toHaveBeenCalledWith( 'https://example.test/wp-admin/index.php' );
	} );

	it( 'marks completion on the last step done click', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( {
			...CONFIG,
			screenId: 'options-reading',
			resumeStepId: 'save-changes',
			progress: {
				status: 'in_progress',
				step_id: 'save-changes',
				version: 2,
			},
		}, driverFactory, request );
		guidedTours.init();

		// Act.
		driver.getState.mockReturnValue( 1 );
		driverConfig.onDoneClick();
		await guidedTours.progressRequest;

		// Assert.
		const body = request.mock.calls[ 0 ][ 1 ].body;
		expect( body.get( 'status' ) ).toBe( 'completed' );
		expect( body.get( 'stepId' ) ).toBe( 'save-changes' );
		expect( driver.destroy ).toHaveBeenCalled();
	} );

	it( 'saves dismissed progress when the tour is closed', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( CONFIG, driverFactory, request );
		guidedTours.init();

		// Act.
		driverConfig.onDestroyed( null, { data: { id: 'settings-menu' } }, { reason: 'close' } );
		await guidedTours.progressRequest;

		// Assert.
		const body = request.mock.calls[ 0 ][ 1 ].body;
		expect( body.get( 'status' ) ).toBe( 'dismissed' );
		expect( body.get( 'stepId' ) ).toBe( 'settings-menu' );
	} );

	it( 'serializes progress updates', async () => {
		// Arrange.
		let resolveFirstRequest;
		request
			.mockImplementationOnce( () => new Promise( ( resolve ) => {
				resolveFirstRequest = resolve;
			} ) )
			.mockResolvedValueOnce( {} );
		const guidedTours = new GuidedTours( CONFIG, driverFactory, request );
		guidedTours.init();

		// Act.
		driverConfig.onHighlighted( null, driverConfig.steps[ 0 ] );
		await Promise.resolve();

		// Assert.
		expect( request ).toHaveBeenCalledTimes( 1 );

		// Act.
		resolveFirstRequest( {} );
		await guidedTours.progressRequest;
		driverConfig.onHighlighted( null, { data: { id: 'settings-menu' } } );
		await guidedTours.progressRequest;

		// Assert.
		expect( request ).toHaveBeenCalledTimes( 2 );
	} );

	describe( 'invitation', () => {
		const INVITATION = {
			selector: '#menu-settings',
			title: 'New look',
			description: 'Take a tour.',
			start_label: 'Start tour',
			dismiss_label: 'Not now',
		};

		const createInvitedTours = ( screenId ) => new GuidedTours( {
			...CONFIG,
			screenId,
			resumeStepId: '',
			shouldInvite: true,
			tour: {
				...TOUR,
				invitation: INVITATION,
				steps: [ { ...TOUR.steps[ 0 ], url: 'index.php' }, ...TOUR.steps.slice( 1 ) ],
			},
		}, driverFactory, request );

		beforeEach( () => {
			document.body.innerHTML = '<div id="menu-settings"></div>';
			jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		} );

		it( 'invitation popover aligns to start', () => {
			// Arrange.
			const guidedTours = createInvitedTours( 'options-general' );

			// Act.
			guidedTours.init();

			// Assert.
			expect( driver.highlight ).toHaveBeenCalledWith( expect.objectContaining( {
				popover: expect.objectContaining( { align: 'start' } ),
			} ) );
		} );

		it( 'highlights the invitation without starting the tour', () => {
			// Arrange.
			const guidedTours = createInvitedTours( 'options-general' );

			// Act.
			guidedTours.init();

			// Assert.
			expect( driver.highlight ).toHaveBeenCalledWith( expect.objectContaining( { element: INVITATION.selector } ) );
			expect( driver.drive ).not.toHaveBeenCalled();
		} );

		it( 'saves dismissed progress when the invitation is dismissed', async () => {
			// Arrange.
			const guidedTours = createInvitedTours( 'options-general' );
			guidedTours.init();

			// Act.
			driverConfig.onDestroyed();
			await guidedTours.progressRequest;

			// Assert.
			expect( request.mock.calls[ 0 ][ 1 ].body.get( 'status' ) ).toBe( 'dismissed' );
		} );

		it( 'navigates to the first step screen when started from another screen', async () => {
			// Arrange.
			const guidedTours = createInvitedTours( 'options-general' );
			guidedTours.init();

			// Act.
			driverConfig.onNextClick();
			await guidedTours.progressRequest;
			await Promise.resolve();

			// Assert.
			expect( request.mock.calls[ 0 ][ 1 ].body.get( 'status' ) ).toBe( 'in_progress' );
			expect( window.location.assign ).toHaveBeenCalledWith( 'https://example.test/wp-admin/index.php' );
		} );

		it( 'starts the tour when the first step is on the current screen', () => {
			// Arrange.
			const guidedTours = createInvitedTours( 'dashboard' );
			guidedTours.init();

			// Act.
			driverConfig.onNextClick();

			// Assert.
			expect( driver.drive ).toHaveBeenCalledWith( 0 );
		} );
	} );

	describe( 'editor', () => {
		const START_TOUR_EVENT = 'elementor/guided-tours/start';
		const SNAPSHOT = { selection: 'non_atomic', route: 'panel/page-settings/settings', args: {} };

		const EDITOR_TOUR = {
			id: 'editor-experience',
			version: 1,
			steps: [
				{ id: 'add-element', screen: 'elementor-editor', selector: '#add-element', title: 'Add', description: 'Add.', side: 'right' },
				{ id: 'my-widgets', screen: 'elementor-editor', selector: '#my-widgets', title: 'Mine', description: 'Mine.', side: 'right', action: 'open-my-widgets' },
				{ id: 'legacy', screen: 'elementor-editor', selector: '#legacy', title: 'Legacy', description: 'Legacy.', side: 'right', action: 'open-legacy-elements' },
			],
		};

		const createEditorConfig = ( overrides = {} ) => ( {
			...CONFIG,
			ajax: { ...CONFIG.ajax, restartAction: 'elementor_guided_tours_restart' },
			context: 'editor',
			screenId: 'elementor-editor',
			resumeStepId: '',
			shouldInvite: '',
			progress: [],
			tour: [],
			menuTours: [ { id: EDITOR_TOUR.id, label: 'Take a tour', tour: EDITOR_TOUR } ],
			...overrides,
		} );

		const flush = () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		const startTourEvent = ( tourId = EDITOR_TOUR.id ) => {
			window.dispatchEvent( new CustomEvent( START_TOUR_EVENT, { detail: { tourId } } ) );
		};

		const getRequestBodies = () => request.mock.calls.map( ( [ , options ] ) => options.body );

		let drivers;
		let startListeners;

		beforeEach( () => {
			drivers = [];
			startListeners = [];
			driverFactory = jest.fn( ( config ) => {
				const instance = {
					config,
					destroy: jest.fn( () => config.onDestroyed?.( null, instance.activeStep ?? config.steps?.[ 0 ], { reason: 'api' } ) ),
					drive: jest.fn(),
					getConfig: jest.fn( ( key ) => ( 'steps' === key ? config.steps : undefined ) ),
					getState: jest.fn( ( key ) => ( 'activeIndex' === key ? 0 : undefined ) ),
					highlight: jest.fn(),
					moveNext: jest.fn(),
					movePrevious: jest.fn(),
				};

				driverConfig = config;
				drivers.push( instance );

				return instance;
			} );
			const addEventListener = window.addEventListener.bind( window );
			jest.spyOn( window, 'addEventListener' ).mockImplementation( ( type, listener, ...args ) => {
				if ( START_TOUR_EVENT === type ) {
					startListeners.push( listener );
				}

				return addEventListener( type, listener, ...args );
			} );
			captureEditorPanelState.mockReset().mockReturnValue( SNAPSHOT );
			restoreEditorPanelState.mockReset().mockResolvedValue();
			runStepAction.mockReset().mockResolvedValue();
			document.body.innerHTML = '<div id="add-element"></div>';
			jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		} );

		afterEach( () => {
			startListeners.forEach( ( listener ) => window.removeEventListener( START_TOUR_EVENT, listener ) );
			jest.restoreAllMocks();
		} );

		const startEditorTour = async ( overrides = {} ) => {
			const guidedTours = new GuidedTours( createEditorConfig( overrides ), driverFactory, request );
			guidedTours.init();
			startTourEvent();
			await flush();

			return guidedTours;
		};

		it( 'restarts a menu tour in place on the start event', async () => {
			// Arrange.
			const guidedTours = new GuidedTours( createEditorConfig(), driverFactory, request );
			guidedTours.init();

			// Act.
			startTourEvent();
			await flush();
			await guidedTours.progressRequest;

			// Assert.
			const body = getRequestBodies()[ 0 ];
			expect( body.get( 'action' ) ).toBe( 'elementor_guided_tours_restart' );
			expect( body.get( 'nonce' ) ).toBe( 'nonce' );
			expect( body.get( 'tourId' ) ).toBe( EDITOR_TOUR.id );
			expect( drivers[ 0 ].drive ).toHaveBeenCalledWith( 0 );
			expect( window.location.assign ).not.toHaveBeenCalled();
		} );

		it( 'runs the first step action and captures the panel state before driving', async () => {
			// Arrange.
			const tour = { ...EDITOR_TOUR, steps: EDITOR_TOUR.steps.slice( 1 ) };

			// Act.
			await startEditorTour( { menuTours: [ { id: tour.id, label: 'Take a tour', tour } ] } );

			// Assert.
			expect( captureEditorPanelState ).toHaveBeenCalledTimes( 1 );
			expect( runStepAction ).toHaveBeenCalledWith( 'open-my-widgets' );
			expect( captureEditorPanelState.mock.invocationCallOrder[ 0 ] ).toBeLessThan( runStepAction.mock.invocationCallOrder[ 0 ] );
			expect( runStepAction.mock.invocationCallOrder[ 0 ] ).toBeLessThan( drivers[ 0 ].drive.mock.invocationCallOrder[ 0 ] );
		} );

		it( 'runs the next step action before moving next in the editor', async () => {
			// Arrange.
			let resolveAction;
			await startEditorTour();
			runStepAction.mockImplementationOnce( () => new Promise( ( resolve ) => {
				resolveAction = resolve;
			} ) );

			// Act.
			driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
			await flush();

			// Assert.
			expect( runStepAction ).toHaveBeenCalledWith( 'open-my-widgets' );
			expect( drivers[ 0 ].moveNext ).not.toHaveBeenCalled();

			// Act.
			resolveAction();
			await flush();

			// Assert.
			expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'ignores repeated next clicks while a step action is pending', async () => {
			// Arrange.
			let resolveAction;
			await startEditorTour();
			runStepAction.mockImplementationOnce( () => new Promise( ( resolve ) => {
				resolveAction = resolve;
			} ) );

			// Act.
			driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
			driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
			resolveAction();
			await flush();

			// Assert.
			expect( runStepAction ).toHaveBeenCalledTimes( 1 );
			expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'runs the previous step action before moving back in the editor', async () => {
			// Arrange.
			let resolveAction;
			await startEditorTour();
			runStepAction.mockImplementationOnce( () => new Promise( ( resolve ) => {
				resolveAction = resolve;
			} ) );

			// Act.
			driverConfig.onPrevClick( null, driverConfig.steps[ 2 ], { driver: drivers[ 0 ] } );
			await flush();

			// Assert.
			expect( runStepAction ).toHaveBeenCalledWith( 'open-my-widgets' );
			expect( drivers[ 0 ].movePrevious ).not.toHaveBeenCalled();

			// Act.
			resolveAction();
			await flush();

			// Assert.
			expect( drivers[ 0 ].movePrevious ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'runs the next step action on done click when Driver sees no next target', async () => {
			// Arrange.
			await startEditorTour();
			drivers[ 0 ].getActiveStep = () => driverConfig.steps[ 1 ];

			// Act.
			driverConfig.onDoneClick();
			await flush();

			// Assert.
			expect( runStepAction ).toHaveBeenCalledWith( 'open-legacy-elements' );
			expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'does not run step actions in admin context', () => {
			// Arrange.
			document.body.innerHTML = '<div id="add-element"></div><div id="my-widgets"></div>';
			const guidedTours = new GuidedTours( {
				...CONFIG,
				context: 'admin',
				screenId: 'elementor-editor',
				resumeStepId: 'add-element',
				tour: EDITOR_TOUR,
			}, driverFactory, request );
			guidedTours.init();

			// Act.
			driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
			driverConfig.onPrevClick( null, driverConfig.steps[ 1 ], { driver: { ...drivers[ 0 ], hasPreviousStep: () => true } } );

			// Assert.
			expect( runStepAction ).not.toHaveBeenCalled();
			expect( captureEditorPanelState ).not.toHaveBeenCalled();
			expect( drivers[ 0 ].drive ).toHaveBeenCalledWith( 0 );
			expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 1 );
			expect( drivers[ 0 ].movePrevious ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'drops editor steps without action whose target is missing', async () => {
			// Arrange.
			const tour = {
				...EDITOR_TOUR,
				steps: [
					EDITOR_TOUR.steps[ 0 ],
					{ ...EDITOR_TOUR.steps[ 0 ], id: 'missing-plain', selector: '#missing' },
					{ ...EDITOR_TOUR.steps[ 1 ], id: 'missing-with-action', selector: '#missing' },
				],
			};

			// Act.
			await startEditorTour( { menuTours: [ { id: tour.id, label: 'Take a tour', tour } ] } );

			// Assert.
			expect( driverConfig.steps.map( ( step ) => step.data.id ) ).toEqual( [ 'add-element', 'missing-with-action' ] );
		} );

		it( 'editor progress counts only the steps passed to Driver', async () => {
			// Arrange.
			const tour = {
				...EDITOR_TOUR,
				steps: [
					EDITOR_TOUR.steps[ 0 ],
					{ ...EDITOR_TOUR.steps[ 0 ], id: 'missing-plain', selector: '#missing' },
					EDITOR_TOUR.steps[ 1 ],
				],
			};
			await startEditorTour( { menuTours: [ { id: tour.id, label: 'Take a tour', tour } ] } );
			const popover = { progress: { textContent: '' }, nextButton: { textContent: 'Done' } };

			// Act.
			driverConfig.onPopoverRender( popover, { state: { activeStep: driverConfig.steps[ 1 ] } } );

			// Assert.
			expect( popover.progress.textContent ).toBe( '2 of 2' );
			expect( popover.nextButton.textContent ).toBe( 'Done' );
		} );

		it( 'restores the editor panel state when the tour is dismissed', async () => {
			// Arrange.
			const guidedTours = await startEditorTour();

			// Act.
			driverConfig.onDestroyed( null, driverConfig.steps[ 1 ], { reason: 'close' } );
			await guidedTours.progressRequest;
			await flush();

			// Assert.
			expect( restoreEditorPanelState ).toHaveBeenCalledWith( SNAPSHOT );
			expect( getRequestBodies().some( ( body ) => 'dismissed' === body.get( 'status' ) ) ).toBe( true );
		} );

		it( 'restores the editor panel state before showing the completion modal', async () => {
			// Arrange.
			const completion = { title: 'Done!', description: 'You made it.', cta_label: 'Start building' };
			const tour = { ...EDITOR_TOUR, completion };
			let modalAtRestore = null;
			restoreEditorPanelState.mockImplementation( async () => {
				modalAtRestore = document.querySelector( '.elementor-guided-tour-modal' );
			} );
			const guidedTours = await startEditorTour( { menuTours: [ { id: tour.id, label: 'Take a tour', tour } ] } );
			drivers[ 0 ].getActiveStep = () => driverConfig.steps[ 2 ];

			// Act.
			driverConfig.onDoneClick();
			await guidedTours.progressRequest;
			await flush();

			// Assert.
			expect( restoreEditorPanelState ).toHaveBeenCalledWith( SNAPSHOT );
			expect( modalAtRestore ).toBeNull();
			expect( document.querySelector( '.elementor-guided-tour-modal' ) ).not.toBeNull();
		} );

		it( 'does not dismiss or restore when restarting an active tour', async () => {
			// Arrange.
			const guidedTours = await startEditorTour();

			// Act.
			startTourEvent();
			await flush();
			await guidedTours.progressRequest;

			// Assert.
			expect( drivers[ 0 ].destroy ).toHaveBeenCalled();
			expect( drivers[ 1 ].drive ).toHaveBeenCalledWith( 0 );
			expect( restoreEditorPanelState ).not.toHaveBeenCalled();
			expect( getRequestBodies().some( ( body ) => 'dismissed' === body.get( 'status' ) ) ).toBe( false );
		} );

		it( 'stays on the editor when a restarted tour is dismissed', async () => {
			// Arrange.
			window.sessionStorage.setItem( 'elementorGuidedToursOrigin', 'https://example.test/wp-admin/index.php' );
			const guidedTours = await startEditorTour();

			// Act.
			driverConfig.onDestroyed( null, driverConfig.steps[ 0 ], { reason: 'close' } );
			await guidedTours.progressRequest;

			// Assert.
			expect( window.location.assign ).not.toHaveBeenCalled();
		} );

		it( 'does not navigate away when a tour started from the editor invitation is dismissed', async () => {
			// Arrange.
			window.sessionStorage.removeItem( 'elementorGuidedToursOrigin' );
			window.location.href = 'https://example.test/wp-admin/post.php?post=1&action=elementor';
			const invitation = {
				selector: '#add-element',
				title: 'New editor',
				description: 'Take a tour.',
				start_label: 'Start tour',
				dismiss_label: 'Not now',
			};
			const guidedTours = new GuidedTours( createEditorConfig( {
				shouldInvite: '1',
				tour: { ...EDITOR_TOUR, invitation },
			} ), driverFactory, request );
			guidedTours.init();
			drivers[ 0 ].config.onNextClick();
			await flush();
			window.location.href = 'https://example.test/wp-admin/post.php?post=1&action=elementor&active-document=5';

			// Act.
			driverConfig.onDestroyed( null, driverConfig.steps[ 0 ], { reason: 'close' } );
			await guidedTours.progressRequest;

			// Assert.
			expect( drivers[ 1 ].drive ).toHaveBeenCalledWith( 0 );
			expect( window.sessionStorage.getItem( 'elementorGuidedToursOrigin' ) ).toBeNull();
			expect( window.location.assign ).not.toHaveBeenCalled();
		} );

		it( 'stays on the editor when the completion modal closes', async () => {
			// Arrange.
			const completion = { title: 'Done!', description: 'You made it.', cta_label: 'Start building' };
			const tour = { ...EDITOR_TOUR, completion };
			const guidedTours = await startEditorTour( { menuTours: [ { id: tour.id, label: 'Take a tour', tour } ] } );
			drivers[ 0 ].getActiveStep = () => driverConfig.steps[ 2 ];
			driverConfig.onDoneClick();
			await guidedTours.progressRequest;
			await flush();
			window.sessionStorage.setItem( 'elementorGuidedToursOrigin', 'https://example.test/wp-admin/index.php' );

			// Act.
			document.querySelector( '.elementor-guided-tour-modal__close' ).click();

			// Assert.
			expect( window.sessionStorage.getItem( 'elementorGuidedToursOrigin' ) ).toBeNull();
			expect( window.location.assign ).not.toHaveBeenCalled();
		} );

		it( 'closes the invitation without dismissing when a tour restarts', async () => {
			// Arrange.
			const invitation = {
				selector: '#add-element',
				title: 'New editor',
				description: 'Take a tour.',
				start_label: 'Start tour',
				dismiss_label: 'Not now',
			};
			const guidedTours = new GuidedTours( createEditorConfig( {
				shouldInvite: '1',
				tour: { ...EDITOR_TOUR, invitation },
			} ), driverFactory, request );
			guidedTours.init();

			// Act.
			startTourEvent();
			await flush();
			await guidedTours.progressRequest;

			// Assert.
			expect( drivers[ 0 ].highlight ).toHaveBeenCalled();
			expect( drivers[ 0 ].destroy ).toHaveBeenCalled();
			expect( drivers[ 1 ].drive ).toHaveBeenCalledWith( 0 );
			expect( getRequestBodies().some( ( body ) => 'dismissed' === body.get( 'status' ) ) ).toBe( false );
		} );
	} );
} );
