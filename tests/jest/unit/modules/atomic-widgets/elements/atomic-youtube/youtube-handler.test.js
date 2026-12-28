jest.mock( '@elementor/frontend-handlers', () => ( {
	register: jest.fn(),
} ), { virtual: true } );

const RENDERED_EVENT = 'elementor/element/rendered';
const VIDEO_URL = 'https://www.youtube.com/watch?v=M7lc1UVf-VE';

describe( 'YouTube handler', () => {
	let startHandler;
	let controller;

	beforeEach( async () => {
		jest.resetModules();
		document.body.innerHTML = '<div id="page"></div><div id="popup"></div>';
		controller = new AbortController();

		window.YT = {
			loaded: true,
			PlayerState: { ENDED: 0 },
			Player: jest.fn( () => ( { destroy: jest.fn() } ) ),
		};

		await import( 'elementor/modules/atomic-widgets/elements/atomic-youtube/youtube-handler' );

		const { register } = jest.requireMock( '@elementor/frontend-handlers' );
		startHandler = register.mock.calls.at( -1 )[ 0 ].callback;
	} );

	afterEach( () => {
		controller.abort();
		delete window.YT;
	} );

	const mountVideo = async ( settings = {} ) => {
		const element = document.createElement( 'div' );
		element.setAttribute( 'data-settings', JSON.stringify( { source: VIDEO_URL, ...settings } ) );
		document.querySelector( '#page' ).append( element );

		const unmount = startHandler( { element, signal: controller.signal } );
		await Promise.resolve();

		return { element, unmount };
	};

	const getPlayers = () => window.YT.Player.mock.results.map( ( { value } ) => value );

	const move = ( element ) => {
		document.querySelector( '#popup' ).append( element );
		element.dispatchEvent( new CustomEvent( RENDERED_EVENT, { bubbles: true } ) );
	};

	it( 'should replace the player when the element moves, since moving an iframe reloads it', async () => {
		// Arrange.
		const { element, unmount } = await mountVideo();

		// Act.
		move( element );

		// Assert.
		const [ firstPlayer, secondPlayer ] = getPlayers();

		expect( getPlayers() ).toHaveLength( 2 );
		expect( firstPlayer.destroy ).toHaveBeenCalledTimes( 1 );

		unmount();
		expect( secondPlayer.destroy ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should keep the player when a nested element renders', async () => {
		// Arrange.
		const { element } = await mountVideo();
		const child = element.appendChild( document.createElement( 'div' ) );

		// Act.
		child.dispatchEvent( new CustomEvent( RENDERED_EVENT, { bubbles: true } ) );

		// Assert.
		expect( getPlayers() ).toHaveLength( 1 );
	} );

	it( 'should not create a player on a move after the handler ended', async () => {
		// Arrange.
		const { element, unmount } = await mountVideo();
		controller.abort();
		unmount();

		// Act.
		move( element );

		// Assert.
		expect( getPlayers() ).toHaveLength( 1 );
	} );
} );
