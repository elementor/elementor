jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateListenTo: jest.fn(),
	v1ReadyEvent: jest.fn( () => ( { type: 'v1-ready' } ) ),
	isExperimentActive: jest.fn( () => true ),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn(),
	createElement: jest.fn(),
	deleteElement: jest.fn(),
	getContainer: jest.fn(),
} ) );

const httpGet = jest.fn( () => Promise.resolve( { data: { data: [ 'form' ] } } ) );

jest.mock( '@elementor/http-client', () => ( {
	httpService: () => ( { get: httpGet } ),
} ) );

import { __privateListenTo as listenTo, isExperimentActive, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { initV3ConvertWidget } from '../init-convert';

describe( 'initV3ConvertWidget', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( isExperimentActive ).mockReturnValue( true );
		delete ( window as { elementor?: unknown } ).elementor;
	} );

	it( 'registers the widget context-menu filter on v1 ready', () => {
		// Arrange
		const addFilter = jest.fn();
		( window as { elementor?: { hooks: { addFilter: typeof addFilter } } } ).elementor = {
			hooks: { addFilter },
		};

		// Act
		initV3ConvertWidget();

		// Assert
		expect( isExperimentActive ).toHaveBeenCalledWith( 'e_composite_widgets' );
		expect( listenTo ).toHaveBeenCalledWith( v1ReadyEvent(), expect.any( Function ) );

		const readyCallback = jest.mocked( listenTo ).mock.calls[ 0 ][ 1 ];
		readyCallback( {
			type: 'window-event',
			event: 'elementor:init',
			originalEvent: new Event( 'elementor:init' ),
		} );

		expect( addFilter ).toHaveBeenCalledWith( 'elements/widget/contextMenuGroups', expect.any( Function ), 20 );
		expect( httpGet ).toHaveBeenCalledWith( 'elementor/v1/legacy-converter/types' );
	} );

	it( 'does nothing without the composite widgets experiment', () => {
		// Arrange
		jest.mocked( isExperimentActive ).mockReturnValue( false );

		// Act
		initV3ConvertWidget();

		// Assert
		expect( listenTo ).not.toHaveBeenCalled();
	} );
} );
