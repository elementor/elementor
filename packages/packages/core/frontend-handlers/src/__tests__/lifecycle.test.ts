import { init, registerWidgetHandler, unregisterWidgetHandler, type WidgetHandler } from '../index';

const WIDGET_ID = 'elementor/pro/navigator';
const BROKEN_WIDGET_ID = 'acme/widgets/broken';
const ELEMENT_TYPE = 'e-flexbox';

const createWidget = ( { id = 'widget', widgetId = WIDGET_ID, settings = '{}' } = {} ) => {
	const element = document.createElement( 'div' );

	element.dataset.id = id;
	element.dataset.eType = ELEMENT_TYPE;
	element.dataset.eHandler = widgetId;
	element.dataset.eSettings = settings;

	return element;
};

const dispatchLifecycle = ( name: 'render' | 'destroy', element: HTMLElement ) =>
	window.dispatchEvent(
		new CustomEvent( `elementor/element/${ name }`, {
			detail: { id: element.dataset.id, type: ELEMENT_TYPE, element },
		} )
	);

const nextFrame = () => new Promise( ( resolve ) => requestAnimationFrame( resolve ) );

const waitForObserver = async () => {
	await nextFrame();
	await nextFrame();
};

describe( 'Handlers lifecycle', () => {
	beforeAll( () => {
		init();
	} );

	afterEach( async () => {
		document.body.innerHTML = '';
		await waitForObserver();
		[ WIDGET_ID, BROKEN_WIDGET_ID ].forEach( unregisterWidgetHandler );
		jest.restoreAllMocks();
	} );

	const mountWidget = async ( callback: WidgetHandler ) => {
		registerWidgetHandler( WIDGET_ID, callback );

		const element = createWidget();
		document.body.append( element );
		await waitForObserver();

		return element;
	};

	describe( 'errors', () => {
		let logError: jest.SpyInstance;

		beforeEach( () => {
			logError = jest.spyOn( console, 'error' ).mockImplementation( () => {} );
		} );

		it.each( [
			[ 'its handler throws', '{}' ],
			[ 'its settings are not valid JSON', '{broken' ],
		] )( 'should start the next widgets when %s', ( _, settings ) => {
			// Arrange.
			const handler = jest.fn();
			registerWidgetHandler( BROKEN_WIDGET_ID, () => {
				throw new Error( 'Broken widget' );
			} );
			registerWidgetHandler( WIDGET_ID, handler );
			document.body.append(
				createWidget( { id: 'broken', widgetId: BROKEN_WIDGET_ID, settings } ),
				createWidget()
			);

			// Act.
			document.dispatchEvent( new Event( 'DOMContentLoaded' ) );

			// Assert.
			expect( handler ).toHaveBeenCalledTimes( 1 );
			expect( logError ).toHaveBeenCalled();
		} );

		it( 'should restart a widget whose cleanup throws', async () => {
			// Arrange.
			const handler = jest.fn( () => () => {
				throw new Error( 'Broken cleanup' );
			} );
			const element = await mountWidget( handler );

			// Act.
			dispatchLifecycle( 'render', element );

			// Assert.
			expect( handler ).toHaveBeenCalledTimes( 2 );
			expect( logError ).toHaveBeenCalled();
		} );
	} );

	describe( 'removing and moving', () => {
		it.each( [
			[ 'the widget', ( element: HTMLElement ) => element.remove() ],
			[ 'its parent', ( element: HTMLElement ) => element.parentElement?.remove() ],
		] )( 'should clean up when %s is removed from the page', async ( _, remove ) => {
			// Arrange.
			const cleanup = jest.fn();
			const handler = jest.fn( () => cleanup );
			const element = await mountWidget( handler );
			const parent = document.createElement( 'div' );
			document.body.append( parent );
			parent.append( element );
			await waitForObserver();
			expect( cleanup ).not.toHaveBeenCalled();

			// Act.
			remove( element );
			await waitForObserver();

			// Assert.
			expect( cleanup ).toHaveBeenCalledTimes( 1 );
			expect( ( handler.mock.calls as unknown as [ { signal: AbortSignal } ][] )[ 0 ][ 0 ].signal.aborted ).toBe(
				true
			);
		} );

		it( 'should keep a moved widget running, and tell its new parent about it', async () => {
			// Arrange.
			const cleanup = jest.fn();
			const handler = jest.fn( () => cleanup );
			const onRendered = jest.fn();
			const element = await mountWidget( handler );
			const parent = document.createElement( 'div' );
			parent.addEventListener( 'elementor/element/rendered', onRendered );
			document.body.append( parent );

			// Act.
			parent.append( element );
			await waitForObserver();

			// Assert.
			expect( handler ).toHaveBeenCalledTimes( 1 );
			expect( cleanup ).not.toHaveBeenCalled();
			expect( onRendered ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should start again when a removed widget returns later', async () => {
			// Arrange.
			const handler = jest.fn();
			const element = await mountWidget( handler );
			element.remove();
			await waitForObserver();

			// Act.
			document.body.append( element );
			await waitForObserver();

			// Assert.
			expect( handler ).toHaveBeenCalledTimes( 2 );
		} );

		it( 'should not start a widget that was added and removed in the same frame', async () => {
			// Arrange.
			const handler = jest.fn();
			registerWidgetHandler( WIDGET_ID, handler );
			const element = createWidget();

			// Act.
			document.body.append( element );
			element.remove();
			await waitForObserver();

			// Assert.
			expect( handler ).not.toHaveBeenCalled();
		} );

		// The editor renders an element before its children exist, and some handlers need the children to start.
		it( 'should start again when an element rendered in advance is first inserted', async () => {
			// Arrange.
			const handler = jest.fn();
			registerWidgetHandler( WIDGET_ID, handler );
			const element = createWidget();
			dispatchLifecycle( 'render', element );
			await nextFrame();

			// Act.
			document.body.append( element );
			await waitForObserver();

			// Assert.
			expect( handler ).toHaveBeenCalledTimes( 2 );
		} );
	} );

	describe( 'rendering before the element is connected', () => {
		it( 'should leave one running handler after two renders', async () => {
			// Arrange.
			const signals: AbortSignal[] = [];
			registerWidgetHandler( WIDGET_ID, ( { signal } ) => {
				signals.push( signal );

				return undefined;
			} );
			const element = createWidget();

			// Act.
			dispatchLifecycle( 'render', element );
			dispatchLifecycle( 'render', element );
			await nextFrame();

			// Assert.
			expect( signals.map( ( { aborted } ) => aborted ) ).toEqual( [ false ] );
		} );

		it( 'should not start a handler destroyed before the frame', async () => {
			// Arrange.
			const handler = jest.fn();
			registerWidgetHandler( WIDGET_ID, handler );
			const element = createWidget();

			// Act.
			dispatchLifecycle( 'render', element );
			dispatchLifecycle( 'destroy', element );
			await nextFrame();

			// Assert.
			expect( handler ).not.toHaveBeenCalled();
		} );
	} );
} );
