import {
	init,
	MAX_EVENT_WAIT_MS,
	registerWidgetHandler,
	unregisterWidgetHandler,
	WIDGET_EVENT_NAME,
	type WidgetEventDetail,
	type WidgetHandler,
} from '../index';
import { waitForObserver } from './utils';

const WIDGET_ID = 'elementor/pro/navigator';
const EVENT_NAME = 'item-enter';

// jsdom doesn't implement AbortSignal.any().
const anySignal = ( signals: AbortSignal[] ) => {
	const controller = new AbortController();

	signals.forEach( ( signal ) => {
		if ( signal.aborted ) {
			controller.abort();
		}

		signal.addEventListener( 'abort', () => controller.abort(), { once: true } );
	} );

	return controller.signal;
};

describe( 'registerWidgetHandler', () => {
	beforeAll( () => {
		AbortSignal.any ??= anySignal;
		init();
	} );

	beforeEach( async () => {
		document.body.innerHTML = `
			<div id="outer" data-id="outer" data-e-type="e-flexbox" data-e-part="root" data-e-handler="${ WIDGET_ID }" data-e-settings='{"initial":2}'>
				<div id="outer-card" data-e-part="card">
					<div data-id="inner" data-e-type="e-flexbox" data-e-part="root" data-e-handler="acme/widgets/other" data-e-settings="{}">
						<div id="inner-card" data-e-part="card"></div>
					</div>
				</div>
			</div>
		`;
		// A late observer frame would render the widget again in the middle of a test.
		await waitForObserver();
	} );

	afterEach( () => {
		unregisterWidgetHandler( WIDGET_ID );
	} );

	const mountWidget = ( callback: WidgetHandler ) => {
		registerWidgetHandler( WIDGET_ID, callback );

		const element = document.getElementById( 'outer' ) as Element;

		window.dispatchEvent(
			new CustomEvent( 'elementor/element/render', { detail: { id: 'outer', type: 'e-flexbox', element } } )
		);

		return element;
	};

	it( "should give the handler its settings and only its own widget's parts", () => {
		// Arrange.
		const callback = jest.fn();

		// Act.
		const element = mountWidget( callback );

		// Assert.
		const { settings, getParts } = callback.mock.calls[ 0 ][ 0 ];

		expect( callback ).toHaveBeenCalledTimes( 1 );
		expect( settings ).toEqual( { initial: 2 } );
		expect( getParts( 'card' ) ).toEqual( [ document.getElementById( 'outer-card' ) ] );
		expect( getParts( 'root' ) ).toEqual( [ element ] );
		expect( getParts( 'missing' ) ).toEqual( [] );
	} );

	it( 'should dispatch a bubbling event from the part that names its widget', () => {
		// Arrange.
		const listener = jest.fn();
		document.addEventListener( WIDGET_EVENT_NAME, listener, { once: true } );

		// Act.
		const element = mountWidget( ( { getParts, fireEvent } ) => {
			void fireEvent( getParts( 'card' )[ 0 ], EVENT_NAME, { index: 1 } );

			return undefined;
		} );

		// Assert.
		const event = listener.mock.calls[ 0 ][ 0 ] as CustomEvent;

		expect( event.target ).toBe( document.getElementById( 'outer-card' ) );
		expect( event.detail ).toEqual( {
			name: EVENT_NAME,
			detail: { index: 1 },
			widget: element,
			signal: expect.any( AbortSignal ),
			waitUntil: expect.any( Function ),
		} );
	} );

	describe( 'waiting for an event', () => {
		const fireAndTrack = ( { waitFor, signal }: { waitFor?: Promise< unknown >; signal?: AbortSignal } ) => {
			const onFinish = jest.fn();

			document.addEventListener(
				WIDGET_EVENT_NAME,
				( event ) => {
					if ( waitFor ) {
						( event as CustomEvent< WidgetEventDetail > ).detail.waitUntil( waitFor );
					}
				},
				{ once: true }
			);

			let fire: () => void = () => {};

			mountWidget( ( { getParts, fireEvent } ) => {
				fire = () => {
					void fireEvent( getParts( 'card' )[ 0 ], EVENT_NAME, {}, { signal } ).then( onFinish );
				};

				return undefined;
			} );
			fire();

			return onFinish;
		};

		beforeEach( () => {
			jest.useFakeTimers();
		} );

		afterEach( () => {
			jest.useRealTimers();
		} );

		it( 'should finish right away when nothing waits', async () => {
			// Act.
			const onFinish = fireAndTrack( {} );
			await jest.advanceTimersByTimeAsync( 0 );

			// Assert.
			expect( onFinish ).toHaveBeenCalledTimes( 1 );
		} );

		it.each( [
			[ 'finishes', ( resolve: () => void ) => resolve() ],
			[ 'fails', ( resolve: () => void, reject: () => void ) => reject() ],
		] )( 'should finish when what it waits for %s', async ( _, settle ) => {
			// Arrange.
			let settlePending = () => {};
			const waitFor = new Promise< void >( ( resolve, reject ) => {
				settlePending = () => settle( resolve, reject );
			} );
			const onFinish = fireAndTrack( { waitFor } );
			await jest.advanceTimersByTimeAsync( 0 );
			expect( onFinish ).not.toHaveBeenCalled();

			// Act.
			settlePending();
			await jest.advanceTimersByTimeAsync( 0 );

			// Assert.
			expect( onFinish ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should finish when the signal aborts', async () => {
			// Arrange.
			const controller = new AbortController();
			const onFinish = fireAndTrack( { waitFor: new Promise( () => {} ), signal: controller.signal } );

			// Act.
			controller.abort();
			await jest.advanceTimersByTimeAsync( 0 );

			// Assert.
			expect( onFinish ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should give up at the maximum wait', async () => {
			// Arrange.
			const onFinish = fireAndTrack( { waitFor: new Promise( () => {} ) } );
			await jest.advanceTimersByTimeAsync( MAX_EVENT_WAIT_MS - 1 );
			expect( onFinish ).not.toHaveBeenCalled();

			// Act.
			await jest.advanceTimersByTimeAsync( 1 );

			// Assert.
			expect( onFinish ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should finish and abort the event when the widget is destroyed', async () => {
			// Arrange.
			const listener = jest.fn();
			document.addEventListener( WIDGET_EVENT_NAME, listener, { once: true } );
			const { signal } = new AbortController();
			const onFinish = fireAndTrack( { waitFor: new Promise( () => {} ), signal } );
			const element = document.getElementById( 'outer' );

			// Act.
			window.dispatchEvent(
				new CustomEvent( 'elementor/element/destroy', { detail: { id: 'outer', type: 'e-flexbox', element } } )
			);
			await jest.advanceTimersByTimeAsync( 0 );

			// Assert.
			expect( onFinish ).toHaveBeenCalledTimes( 1 );
			expect( listener.mock.calls[ 0 ][ 0 ].detail.signal.aborted ).toBe( true );
		} );

		it( 'should not deliver an event whose signal is already aborted', async () => {
			// Arrange.
			const listener = jest.fn();
			const controller = new AbortController();
			document.addEventListener( WIDGET_EVENT_NAME, listener );
			controller.abort();

			// Act.
			const onFinish = fireAndTrack( { signal: controller.signal } );
			await jest.advanceTimersByTimeAsync( 0 );
			document.removeEventListener( WIDGET_EVENT_NAME, listener );

			// Assert.
			expect( listener ).not.toHaveBeenCalled();
			expect( onFinish ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should throw when a listener asks to wait after the event was delivered', () => {
			// Arrange.
			const listener = jest.fn();
			document.addEventListener( WIDGET_EVENT_NAME, listener, { once: true } );
			fireAndTrack( {} );
			const { waitUntil } = listener.mock.calls[ 0 ][ 0 ].detail as WidgetEventDetail;

			// Act & Assert.
			expect( () => waitUntil( Promise.resolve() ) ).toThrow(
				expect.objectContaining( { name: 'InvalidStateError' } )
			);
		} );
	} );

	it( 'should run the returned cleanup when the widget is destroyed', () => {
		// Arrange.
		const cleanup = jest.fn();
		const element = mountWidget( () => cleanup );

		// Act.
		window.dispatchEvent(
			new CustomEvent( 'elementor/element/destroy', { detail: { id: 'outer', type: 'e-flexbox', element } } )
		);

		// Assert.
		expect( cleanup ).toHaveBeenCalledTimes( 1 );
	} );
} );
