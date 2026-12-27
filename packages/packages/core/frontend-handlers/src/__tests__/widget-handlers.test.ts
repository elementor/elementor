import {
	init,
	MAX_EVENT_WAIT_MS,
	registerWidgetHandler,
	unregisterWidgetHandler,
	WIDGET_EVENT_NAME,
	type WidgetEventDetail,
	type WidgetHandler,
} from '../index';

const WIDGET_ID = 'elementor/pro/navigator';
const EVENT_NAME = 'item-enter';

describe( 'registerWidgetHandler', () => {
	beforeAll( () => {
		init();
	} );

	beforeEach( () => {
		document.body.innerHTML = `
			<div id="outer" data-id="outer" data-e-type="e-flexbox" data-e-part="root" data-e-handler="${ WIDGET_ID }" data-e-settings='{"initial":2}'>
				<div id="outer-card" data-e-part="card">
					<div data-id="inner" data-e-type="e-flexbox" data-e-part="root" data-e-handler="acme/widgets/other" data-e-settings="{}">
						<div id="inner-card" data-e-part="card"></div>
					</div>
				</div>
			</div>
		`;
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
