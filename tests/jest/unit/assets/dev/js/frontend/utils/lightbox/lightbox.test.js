jest.mock( '@elementor/e-icons', () => ( {} ), { virtual: true } );
jest.mock( 'elementor/assets/dev/js/frontend/utils/lightbox/screenfull', () => ( {} ) );

describe( 'Lightbox', () => {
	const VIDEO_URL = 'https://example.com/video.mp4';

	let lightbox;
	let originalViewModule;

	beforeEach( async () => {
		originalViewModule = global.elementorModules.ViewModule;

		global.elementorModules.ViewModule = { extend: ( properties ) => properties };
		global.elementorFrontend = { config: { experimentalFeatures: {} } };

		lightbox = ( await import( 'elementor/assets/dev/js/frontend/utils/lightbox/lightbox' ) ).default;
	} );

	afterEach( () => {
		global.elementorModules.ViewModule = originalViewModule;
		delete global.elementorFrontend;
		jest.resetModules();
	} );

	describe( 'getHostedVideoAttributes', () => {
		it( 'should keep the video widget playback params', () => {
			// Arrange
			const videoParams = {
				controls: '',
				controlsList: 'nodownload',
				loop: '',
				muted: 'muted',
				playsinline: '',
				poster: 'https://example.com/poster.jpg',
				preload: 'metadata',
			};

			// Act
			const attributes = lightbox.getHostedVideoAttributes( { url: VIDEO_URL, videoParams } );

			// Assert
			expect( attributes ).toEqual( { src: VIDEO_URL, autoplay: '', ...videoParams } );
		} );

		it( 'should ignore params that are not video playback options', () => {
			// Arrange
			const videoParams = {
				'x-init': '1',
				onplay: '1',
				src: 'https://example.org/other.mp4',
				class: 'custom',
			};

			// Act
			const attributes = lightbox.getHostedVideoAttributes( { url: VIDEO_URL, videoParams } );

			// Assert
			expect( attributes ).toEqual( { src: VIDEO_URL, autoplay: '' } );
		} );

		it( 'should use defaults when no params are passed', () => {
			// Act
			const attributes = lightbox.getHostedVideoAttributes( { url: VIDEO_URL } );

			// Assert
			expect( attributes ).toEqual( { src: VIDEO_URL, autoplay: '' } );
		} );
	} );
} );
