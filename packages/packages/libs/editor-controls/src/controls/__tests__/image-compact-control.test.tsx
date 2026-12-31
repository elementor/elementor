import * as React from 'react';
import { createMockPropType, renderControl } from 'test-utils';
import { type PropValue } from '@elementor/editor-props';
import { httpService } from '@elementor/http-client';
import { type UseQueryResult } from '@elementor/query';
import { useWpMediaAttachment, useWpMediaFrame } from '@elementor/wp-media';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

import { ControlActionsProvider } from '../../control-actions/control-actions-context';
import { ControlReplacementsProvider } from '../../control-replacements';
import { useUnfilteredFilesUpload } from '../../hooks/use-unfiltered-files-upload';
import { ImageControl } from '../image-control';
import { formatSizeLabelDimensions, resolveImageSizeDimensions } from '../use-image-size-dimensions';

jest.mock( '@elementor/wp-media', () => ( {
	useWpMediaAttachment: jest.fn(),
	useWpMediaFrame: jest.fn(),
} ) );
jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );
jest.mock( '../../hooks/use-unfiltered-files-upload' );

const IMAGE_URL = 'https://localhost/image.png';

const SIZES = [
	{ label: 'Thumbnail - 150*150', value: 'thumbnail' },
	{ label: 'Large - 1024*1024', value: 'large' },
	{ label: 'Full', value: 'full' },
];

const MEDIA_DETAILS = {
	width: 2560,
	height: 1044,
	sizes: {
		thumbnail: { width: 150, height: 150 },
		large: { width: 1024, height: 418 },
	},
};

const propType = createMockPropType( {
	kind: 'object',
	key: 'image',
	shape: {
		src: createMockPropType( {
			kind: 'object',
			key: 'image-src',
			shape: {
				id: createMockPropType( { kind: 'plain' } ),
				url: createMockPropType( { kind: 'plain' } ),
			},
		} ),
		size: createMockPropType( { kind: 'plain' } ),
	},
} );

const createImageValue = ( attachmentId: number, size = 'large' ) => ( {
	$$type: 'image',
	value: {
		size: { $$type: 'string', value: size },
		src: {
			$$type: 'image-src',
			value: { id: { $$type: 'image-attachment-id', value: attachmentId }, url: null },
		},
	},
} );

const renderCompact = ( value: PropValue, setValue = jest.fn() ) =>
	renderControl( <ImageControl sizes={ SIZES } label="Image" controlVariant="compact" />, {
		bind: 'image',
		propType,
		setValue,
		value,
	} );

describe( 'ImageControl compact variant', () => {
	const open = jest.fn();
	const get = jest.fn();

	beforeEach( () => {
		jest.mocked( useWpMediaAttachment ).mockReturnValue( { data: { url: IMAGE_URL } } as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: false } as UseQueryResult< boolean, Error > );
		jest.mocked( httpService ).mockReturnValue( { get } as never );
		get.mockResolvedValue( { data: { media_details: MEDIA_DETAILS } } );
	} );

	afterEach( () => {
		jest.resetAllMocks();
	} );

	it( 'should render the label and the five-cell bar on one row, without the Resolution select', () => {
		// Act.
		renderCompact( createImageValue( 101 ) );

		// Assert.
		const group = screen.getByRole( 'group', { name: 'Image' } );

		expect( screen.getByText( 'Image' ) ).toBeInTheDocument();
		expect( within( group ).getByRole( 'button', { name: 'Select Image' } ) ).toBeInTheDocument();
		expect( within( group ).getByRole( 'button', { name: 'Upload' } ) ).toBeInTheDocument();
		expect( within( group ).getByRole( 'button', { name: 'Insert URL' } ) ).toBeInTheDocument();
		expect( within( group ).getByRole( 'button', { name: /^Resolution:/ } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'combobox' ) ).not.toBeInTheDocument();
	} );

	it( 'should preview the selected image', () => {
		// Act.
		renderCompact( createImageValue( 102 ) );

		// Assert.
		expect( screen.getByRole( 'presentation' ) ).toHaveAttribute( 'src', IMAGE_URL );
	} );

	it( 'should show a plus icon instead of a preview when there is no image', () => {
		// Arrange.
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );

		// Act.
		renderCompact( null );

		// Assert.
		expect( screen.queryByRole( 'presentation' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Select Image' } ) ).toBeInTheDocument();
	} );

	it.each( [
		{ name: 'Select Image', mode: 'browse' },
		{ name: 'Upload', mode: 'upload' },
		{ name: 'Insert URL', mode: 'url' },
	] )( 'should open the media frame in $mode mode from the $name cell', ( { name, mode } ) => {
		// Arrange.
		renderCompact( createImageValue( 103 ) );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name } ) );

		// Assert.
		expect( open ).toHaveBeenCalledWith( expect.objectContaining( { mode } ) );
	} );

	it( 'should show the generated pixels of the current size', async () => {
		// Act.
		renderCompact( createImageValue( 104, 'large' ) );

		// Assert.
		expect( await screen.findByRole( 'button', { name: 'Resolution: 1024 × 418' } ) ).toBeInTheDocument();
		expect( get ).toHaveBeenCalledWith( 'wp/v2/media/104', { params: { _fields: 'media_details' } } );
	} );

	it( 'should show the size pixels when the media details request fails', async () => {
		// Arrange.
		get.mockRejectedValue( new Error( 'Request failed' ) );

		// Act.
		renderCompact( createImageValue( 107, 'large' ) );

		// Assert.
		await waitFor( () => expect( get ).toHaveBeenCalled() );
		expect( screen.getByRole( 'button', { name: 'Resolution: 1024 × 1024' } ) ).toBeInTheDocument();
	} );

	it( 'should show the size pixels when the image has no attachment', () => {
		// Arrange.
		const value = {
			$$type: 'image',
			value: {
				size: { $$type: 'string', value: 'thumbnail' },
				src: { $$type: 'image-src', value: { id: null, url: { $$type: 'url', value: IMAGE_URL } } },
			},
		};

		// Act.
		renderCompact( value );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Resolution: 150 × 150' } ) ).toBeInTheDocument();
		expect( get ).not.toHaveBeenCalled();
	} );

	it( 'should show the control actions (dynamic tags) when hovering the image cells', async () => {
		// Arrange.
		const DynamicTagsAction = () => <button type="button">Dynamic tags</button>;

		renderControl(
			<ControlActionsProvider items={ [ { id: 'dynamic-tags', MenuItem: DynamicTagsAction } ] }>
				<ImageControl sizes={ SIZES } label="Image" controlVariant="compact" />
			</ControlActionsProvider>,
			{ bind: 'image', propType, setValue: jest.fn(), value: createImageValue( 106 ) }
		);

		// Act.
		fireEvent.mouseOver( screen.getByRole( 'button', { name: 'Select Image' } ) );

		// Assert.
		expect( await screen.findByRole( 'button', { name: 'Dynamic tags' } ) ).toBeVisible();
	} );

	it( 'should keep Resolution beside the replacement when a dynamic tag replaces the image cells', () => {
		// Arrange.
		const DynamicTag = () => <span>Featured image</span>;
		const replacement = {
			component: DynamicTag,
			condition: ( { value }: { value: PropValue } ) =>
				( value as { $$type?: string } | null )?.$$type === 'dynamic',
		};
		const value = {
			$$type: 'image',
			value: {
				size: { $$type: 'string', value: 'large' },
				src: { $$type: 'dynamic', value: { name: 'featured-image', group: 'post' } },
			},
		};

		// Act.
		renderControl(
			<ControlReplacementsProvider replacements={ [ replacement ] }>
				<ImageControl sizes={ SIZES } label="Image" controlVariant="compact" />
			</ControlReplacementsProvider>,
			{ bind: 'image', propType, setValue: jest.fn(), value }
		);

		// Assert.
		expect( screen.getByText( 'Featured image' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Select Image' } ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: /^Resolution:/ } ) ).toBeInTheDocument();
	} );

	it( 'should render the end cell after Resolution', () => {
		// Act.
		renderControl(
			<ImageControl
				sizes={ SIZES }
				label="Image"
				controlVariant="compact"
				endCell={ <button type="button">None</button> }
			/>,
			{ bind: 'image', propType, setValue: jest.fn(), value: createImageValue( 101 ) }
		);

		// Assert.
		const buttons = within( screen.getByRole( 'group', { name: 'Image' } ) ).getAllByRole( 'button' );

		expect( buttons ).toHaveLength( 5 );
		expect( buttons[ 3 ] ).toHaveAccessibleName( /^Resolution:/ );
		expect( buttons[ 4 ] ).toHaveAccessibleName( 'None' );
	} );

	it( 'should draw a muted image faint and restore it on click instead of opening the library', () => {
		// Arrange.
		const onRestore = jest.fn();

		// Act.
		renderControl(
			<ImageControl
				sizes={ SIZES }
				label="Image"
				controlVariant="compact"
				mutedPreview={ { label: 'Restore image', onRestore } }
			/>,
			{ bind: 'image', propType, setValue: jest.fn(), value: createImageValue( 101 ) }
		);
		const restoreButton = screen.getByRole( 'button', { name: 'Restore image' } );
		fireEvent.click( restoreButton );

		// Assert.
		expect( within( restoreButton ).getByRole( 'presentation' ) ).toHaveStyle( { opacity: '0.4' } );
		expect( screen.queryByRole( 'button', { name: 'Select Image' } ) ).not.toBeInTheDocument();
		expect( onRestore ).toHaveBeenCalledWith( true );
		expect( open ).not.toHaveBeenCalled();
	} );

	it( 'should keep the end cell beside Resolution when a dynamic tag replaces the image cells', () => {
		// Arrange.
		const replacement = {
			component: () => <span>Featured image</span>,
			condition: ( { value }: { value: PropValue } ) =>
				( value as { $$type?: string } | null )?.$$type === 'dynamic',
		};
		const value = {
			$$type: 'image',
			value: {
				size: { $$type: 'string', value: 'large' },
				src: { $$type: 'dynamic', value: { name: 'featured-image', group: 'post' } },
			},
		};

		// Act.
		renderControl(
			<ControlReplacementsProvider replacements={ [ replacement ] }>
				<ImageControl
					sizes={ SIZES }
					label="Image"
					controlVariant="compact"
					endCell={ <button type="button">None</button> }
				/>
			</ControlReplacementsProvider>,
			{ bind: 'image', propType, setValue: jest.fn(), value }
		);

		// Assert.
		const buttons = within( screen.getByRole( 'group', { name: 'Image' } ) ).getAllByRole( 'button' );

		expect( screen.getByText( 'Featured image' ) ).toBeInTheDocument();
		expect( buttons ).toHaveLength( 2 );
		expect( buttons[ 0 ] ).toHaveAccessibleName( /^Resolution:/ );
		expect( buttons[ 1 ] ).toHaveAccessibleName( 'None' );
	} );

	it( 'should list the sizes and update the size from the Resolution menu', () => {
		// Arrange.
		const setValue = jest.fn();
		renderCompact( createImageValue( 105, 'large' ), setValue );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: /^Resolution:/ } ) );

		const menu = screen.getByRole( 'menu', { name: 'Resolution' } );

		expect( within( menu ).getAllByRole( 'menuitem' ) ).toHaveLength( SIZES.length );
		expect( within( menu ).getByRole( 'menuitem', { name: 'Large - 1024*1024' } ) ).toHaveClass( 'Mui-selected' );

		fireEvent.click( within( menu ).getByRole( 'menuitem', { name: 'Full' } ) );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( {
			$$type: 'image',
			value: expect.objectContaining( { size: { $$type: 'string', value: 'full' } } ),
		} );
	} );

	it( 'should show an inherited size greyed out, and not mark it in the Resolution menu', () => {
		// Arrange.
		const inherited = createImageValue( 105, 'large' );
		const value = { ...inherited, value: { ...inherited.value, size: null } };

		renderControl( <ImageControl sizes={ SIZES } label="Image" controlVariant="compact" />, {
			bind: 'image',
			propType,
			value,
			placeholder: inherited,
		} );

		const resolution = screen.getByRole( 'button', { name: /^Resolution:/ } );
		const upload = screen.getByRole( 'button', { name: 'Upload' } );

		// Assert.
		expect( getComputedStyle( resolution ).color ).not.toBe( getComputedStyle( upload ).color );

		// Act.
		fireEvent.click( resolution );

		// Assert.
		const menu = screen.getByRole( 'menu', { name: 'Resolution' } );

		within( menu )
			.getAllByRole( 'menuitem' )
			.forEach( ( item ) => expect( item ).not.toHaveClass( 'Mui-selected' ) );
	} );
} );

describe( 'resolveImageSizeDimensions', () => {
	it.each( [
		{ size: 'large', expected: { width: 1024, height: 418 } },
		{ size: 'full', expected: { width: 2560, height: 1044 } },
		{ size: 'medium_large', expected: { width: 2560, height: 1044 } },
		{ size: null, expected: { width: 2560, height: 1044 } },
	] )( 'should resolve $size to its rendered dimensions', ( { size, expected } ) => {
		// Act.
		const dimensions = resolveImageSizeDimensions( MEDIA_DETAILS, size );

		// Assert.
		expect( dimensions ).toEqual( expected );
	} );

	it( 'should return null without media details', () => {
		// Act & Assert.
		expect( resolveImageSizeDimensions( null, 'large' ) ).toBeNull();
	} );
} );

describe( 'formatSizeLabelDimensions', () => {
	it.each( [
		[ 'Large - 1024*1024', '1024 × 1024' ],
		[ 'Medium Large - 768*0', '768 × auto' ],
		[ 'Full', 'Full' ],
	] )( 'should format "%s" as "%s"', ( label, expected ) => {
		// Act & Assert.
		expect( formatSizeLabelDimensions( label ) ).toBe( expected );
	} );
} );
