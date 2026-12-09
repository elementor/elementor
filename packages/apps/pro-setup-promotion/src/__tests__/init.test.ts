import { createRoot } from 'react-dom/client';
import { dispatchRouteOpen, dispatchV1ReadyEvent, dispatchWindowEvent } from 'test-utils';
import {
	ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT,
	getElementsPanelNoticeContainer,
} from '@elementor/editor-elements-panel-notice';

import { init } from '../init';
import { ATOMIC_PANEL_ROUTE, isWidgetsPanelActive } from '../utils/is-widgets-panel-active';

jest.mock( 'react-dom/client', () => ( {
	createRoot: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements-panel-notice', () => ( {
	...jest.requireActual( '@elementor/editor-elements-panel-notice' ),
	ensureLegacyElementsPanelNoticeAreaClass: jest.fn(),
	getElementsPanelNoticeContainer: jest.fn(),
} ) );

jest.mock( '../utils/is-widgets-panel-active', () => ( {
	...jest.requireActual( '../utils/is-widgets-panel-active' ),
	isWidgetsPanelActive: jest.fn(),
} ) );

jest.mock( '../components/pro-setup-panel-promo', () => ( {
	ProSetupPanelPromo: () => null,
} ) );

jest.mock( '../utils/post-reload-connect-success-notification', () => ( {
	showConnectSuccessNotificationAfterReloadIfPending: jest.fn(),
} ) );

const flushMicrotasks = () => new Promise< void >( ( resolve ) => queueMicrotask( resolve ) );

describe( 'pro-setup-promotion init', () => {
	const root = { render: jest.fn(), unmount: jest.fn() };
	const container = document.createElement( 'div' );

	beforeEach( () => {
		window.elementor = { config: { proSetupPromotion: {} } } as never;
		jest.mocked( createRoot ).mockReturnValue( root as never );
		jest.mocked( getElementsPanelNoticeContainer ).mockReturnValue( container );

		// Start every test from an unmounted notice: the module keeps its root between tests.
		jest.mocked( isWidgetsPanelActive ).mockReturnValue( false );

		init();
		dispatchV1ReadyEvent();

		jest.mocked( createRoot ).mockClear();
		root.render.mockClear();
		root.unmount.mockClear();
	} );

	it( 'mounts the notice after the slot-changed event, once the call stack unwinds', async () => {
		// Arrange.
		jest.mocked( isWidgetsPanelActive ).mockReturnValue( true );

		// Act.
		dispatchWindowEvent( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT );

		// Assert.
		expect( createRoot ).not.toHaveBeenCalled();

		await flushMicrotasks();

		expect( createRoot ).toHaveBeenCalledWith( container );
		expect( root.render ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'does not unmount the notice synchronously while a route event is dispatched', async () => {
		// Arrange.
		jest.mocked( isWidgetsPanelActive ).mockReturnValue( true );
		dispatchWindowEvent( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT );
		await flushMicrotasks();

		jest.mocked( isWidgetsPanelActive ).mockReturnValue( false );

		// Act.
		dispatchRouteOpen( ATOMIC_PANEL_ROUTE );

		// Assert.
		expect( root.unmount ).not.toHaveBeenCalled();

		await flushMicrotasks();

		expect( root.unmount ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'coalesces events fired in the same call stack into one sync', async () => {
		// Arrange.
		jest.mocked( isWidgetsPanelActive ).mockReturnValue( true );

		// Act.
		dispatchRouteOpen( ATOMIC_PANEL_ROUTE );
		dispatchWindowEvent( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT );
		dispatchWindowEvent( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT );

		await flushMicrotasks();

		// Assert.
		expect( createRoot ).toHaveBeenCalledTimes( 1 );
		expect( root.render ).toHaveBeenCalledTimes( 1 );
	} );
} );
