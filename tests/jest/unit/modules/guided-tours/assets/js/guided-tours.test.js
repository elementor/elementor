import { GuidedTours } from 'elementor/modules/guided-tours/assets/js/guided-tours';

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
} );
