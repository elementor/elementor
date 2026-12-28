import { handleMediaControlTool } from '../handler';

const ELEMENT_ID = 'el-image-1';
const CONTROL_NAME = 'image';
const PLACEHOLDER_URL = 'https://example.com/placeholder.png';
const NEW_IMAGE = { id: 2793, url: 'https://example.com/camera.png' };

const createContainer = ( {
	control = {},
	dynamic,
}: {
	control?: Record< string, unknown >;
	dynamic?: Record< string, string >;
} = {} ) => {
	const values: Record< string, unknown > = {
		[ CONTROL_NAME ]: { id: '', url: PLACEHOLDER_URL },
		__dynamic__: dynamic,
	};

	return {
		model: { id: ELEMENT_ID },
		settings: {
			controls: {
				[ CONTROL_NAME ]: {
					type: 'media',
					media_types: [ 'image' ],
					ai: { active: true, type: 'media' },
					...control,
				},
			},
			get: jest.fn( ( name: string ) => values[ name ] ),
		},
	};
};

const setImage = () =>
	handleMediaControlTool( {
		action: 'set',
		elementId: ELEMENT_ID,
		controlName: CONTROL_NAME,
		value: NEW_IMAGE,
	} );

describe( 'v3-media-control handler', () => {
	let run: jest.Mock;
	let getContainer: jest.Mock;
	let isAtomicWidget: jest.Mock;

	beforeEach( () => {
		run = jest.fn( () => Promise.resolve() );
		getContainer = jest.fn();
		isAtomicWidget = jest.fn( () => false );

		Object.defineProperty( window, '$e', {
			configurable: true,
			writable: true,
			value: { run },
		} );
		Object.defineProperty( window, 'elementor', {
			configurable: true,
			writable: true,
			value: { getContainer, helpers: { isAtomicWidget } },
		} );
	} );

	afterEach( () => {
		Reflect.deleteProperty( window, '$e' );
		Reflect.deleteProperty( window, 'elementor' );
	} );

	it( 'reads the current image and normalizes an empty id', async () => {
		// Arrange
		getContainer.mockReturnValue( createContainer() );

		// Act
		const result = await handleMediaControlTool( {
			action: 'get',
			elementId: ELEMENT_ID,
			controlName: CONTROL_NAME,
		} );

		// Assert
		expect( result ).toEqual( {
			elementId: ELEMENT_ID,
			controlName: CONTROL_NAME,
			controlType: 'media',
			value: { id: 0, url: PLACEHOLDER_URL },
		} );
	} );

	it( 'writes the image as one external settings change', async () => {
		// Arrange
		const container = createContainer( { control: { default: { size: 'full' } } } );
		getContainer.mockReturnValue( container );

		// Act
		const result = await setImage();

		// Assert
		expect( run ).toHaveBeenCalledTimes( 1 );
		expect( run ).toHaveBeenCalledWith( 'document/elements/settings', {
			container,
			settings: { [ CONTROL_NAME ]: { ...NEW_IMAGE, size: 'full', source: 'library' } },
			options: { external: true },
		} );
		expect( result ).toEqual( {
			success: true,
			elementId: ELEMENT_ID,
			controlName: CONTROL_NAME,
			controlType: 'media',
			value: NEW_IMAGE,
		} );
	} );

	it( 'requires a value for set', async () => {
		// Arrange
		getContainer.mockReturnValue( createContainer() );

		// Act / Assert
		await expect(
			handleMediaControlTool( { action: 'set', elementId: ELEMENT_ID, controlName: CONTROL_NAME } )
		).rejects.toThrow( /value with id and url is required/ );
		expect( run ).not.toHaveBeenCalled();
	} );

	it( 'rejects missing elements', async () => {
		// Arrange
		getContainer.mockReturnValue( null );

		// Act / Assert
		await expect( setImage() ).rejects.toThrow( `Element with ID ${ ELEMENT_ID } not found.` );
		expect( run ).not.toHaveBeenCalled();
	} );

	it( 'rejects atomic elements', async () => {
		// Arrange
		getContainer.mockReturnValue( createContainer() );
		isAtomicWidget.mockReturnValue( true );

		// Act / Assert
		await expect( setImage() ).rejects.toThrow( /atomic element/ );
		expect( run ).not.toHaveBeenCalled();
	} );

	it.each( [
		[ 'non-media controls', { control: { type: 'text' } }, /not a V3 image control/ ],
		[ 'video-only media controls', { control: { media_types: [ 'video' ] } }, /not a V3 image control/ ],
		[ 'controls that opted out of AI', { control: { ai: { active: false } } }, /does not have AI media support/ ],
		[ 'controls bound to a dynamic tag', { dynamic: { [ CONTROL_NAME ]: '[tag]' } }, /uses a dynamic tag/ ],
	] )( 'rejects %s', async ( _, containerOptions, expectedError ) => {
		// Arrange
		getContainer.mockReturnValue( createContainer( containerOptions ) );

		// Act / Assert
		await expect( setImage() ).rejects.toThrow( expectedError );
		expect( run ).not.toHaveBeenCalled();
	} );
} );
