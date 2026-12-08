import { waitForEditorTourReady } from 'elementor/modules/guided-tours/assets/js/editor-readiness';

jest.mock( 'elementor/modules/guided-tours/assets/js/editor-readiness', () => ( {
	waitForEditorTourReady: jest.fn(),
} ) );

jest.mock( 'elementor/modules/guided-tours/assets/js/editor-step-actions', () => ( {
	captureEditorPanelState: jest.fn(),
	restoreEditorPanelState: jest.fn().mockResolvedValue(),
	runStepAction: jest.fn().mockResolvedValue(),
} ) );

const START_TOUR_EVENT = 'elementor/guided-tours/start';

const EDITOR_TOUR = {
	id: 'editor-experience',
	version: 1,
	steps: [
		{ id: 'add-element', screen: 'elementor-editor', selector: '#add-element', title: 'Add', description: 'Add.', side: 'right' },
	],
};

describe( 'guided tours bootstrap in the editor', () => {
	let drivers;

	beforeEach( () => {
		drivers = [];
		document.body.innerHTML = '<div id="add-element"></div>';
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		window.fetch = jest.fn().mockResolvedValue( {} );
		window.driver = {
			js: {
				driver: jest.fn( ( config ) => {
					const instance = { config, destroy: jest.fn(), drive: jest.fn(), highlight: jest.fn() };
					drivers.push( instance );

					return instance;
				} ),
			},
		};
		window.elementorGuidedToursConfig = {
			adminUrl: 'https://example.test/wp-admin/',
			ajax: { action: 'update', restartAction: 'restart', nonce: 'nonce', url: '/wp-admin/admin-ajax.php' },
			context: 'editor',
			i18n: {},
			menuTours: [ { id: EDITOR_TOUR.id, label: 'Take a tour', tour: EDITOR_TOUR } ],
			progress: [],
			resumeStepId: '',
			screenId: 'elementor-editor',
			shouldInvite: '',
			tour: [],
		};
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		delete window.driver;
		delete window.elementorGuidedTours;
		delete window.elementorGuidedToursConfig;
	} );

	it( 'starts a tour requested before the editor is ready exactly once', async () => {
		// Arrange.
		jest.isolateModules( () => {
			require( 'elementor/modules/guided-tours/assets/js/guided-tours' );
		} );
		const [ onReady ] = waitForEditorTourReady.mock.calls[ 0 ];

		// Act.
		window.dispatchEvent( new CustomEvent( START_TOUR_EVENT, { detail: { tourId: EDITOR_TOUR.id } } ) );
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
		onReady();
		window.dispatchEvent( new CustomEvent( START_TOUR_EVENT, { detail: { tourId: 'unknown-tour' } } ) );
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		// Assert.
		expect( drivers ).toHaveLength( 1 );
		expect( drivers[ 0 ].drive ).toHaveBeenCalledTimes( 1 );
		expect( drivers[ 0 ].drive ).toHaveBeenCalledWith( 0 );
		expect( window.elementorGuidedTours ).toBeDefined();
	} );
} );
