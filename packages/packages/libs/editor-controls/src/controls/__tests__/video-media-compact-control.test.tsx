import * as React from 'react';
import { createMockPropType, renderControl } from 'test-utils';
import { type PropValue } from '@elementor/editor-props';
import { useWpMediaAttachment, useWpMediaFrame } from '@elementor/wp-media';
import { fireEvent, screen, within } from '@testing-library/react';

import { ControlActionsProvider } from '../../control-actions/control-actions-context';
import { ControlReplacementsProvider } from '../../control-replacements';
import { VideoMediaControl } from '../video-media-control';

jest.mock( '@elementor/wp-media', () => ( {
	useWpMediaAttachment: jest.fn(),
	useWpMediaFrame: jest.fn(),
} ) );

const VIDEO_URL = 'https://localhost/video.mp4';
const INHERITED_VIDEO_URL = 'https://localhost/inherited.mp4';

const propType = createMockPropType( {
	kind: 'object',
	key: 'video-src',
	shape: {
		id: createMockPropType( { kind: 'plain' } ),
		url: createMockPropType( { kind: 'plain' } ),
	},
} );

const createVideoValue = ( attachmentId: number ) => ( {
	$$type: 'video-src',
	value: { id: { $$type: 'video-attachment-id', value: attachmentId }, url: null },
} );

const createVideoUrlValue = ( url: string ) => ( {
	$$type: 'video-src',
	value: { id: null, url: { $$type: 'url', value: url } },
} );

const renderCompact = ( value: PropValue, extraProps: { placeholder?: PropValue } = {} ) =>
	renderControl( <VideoMediaControl label="Video" controlVariant="compact" />, {
		bind: 'source',
		propType,
		setValue: jest.fn(),
		value,
		...extraProps,
	} );

describe( 'VideoMediaControl compact variant', () => {
	const open = jest.fn();

	beforeEach( () => {
		jest.mocked( useWpMediaAttachment ).mockImplementation(
			( id ) => ( id ? { data: { url: VIDEO_URL } } : {} ) as never
		);
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );
	} );

	afterEach( () => {
		jest.resetAllMocks();
	} );

	it( 'should render the label and the bar with the video, Upload and Insert URL, without the card', () => {
		// Act.
		renderCompact( createVideoValue( 101 ) );

		// Assert.
		const group = screen.getByRole( 'group', { name: 'Video' } );

		expect( screen.getByText( 'Video' ) ).toBeInTheDocument();
		expect( within( group ).getAllByRole( 'button' ) ).toHaveLength( 3 );
		expect( within( group ).getByRole( 'button', { name: 'Select video' } ) ).toBeInTheDocument();
		expect( within( group ).getByRole( 'button', { name: 'Upload' } ) ).toBeInTheDocument();
		expect( within( group ).getByRole( 'button', { name: 'Insert URL' } ) ).toBeInTheDocument();
		expect( screen.queryByAltText( 'No video selected' ) ).not.toBeInTheDocument();
	} );

	it( 'should render the end cell as the last cell of the bar', () => {
		// Act.
		renderControl(
			<VideoMediaControl
				label="Video"
				controlVariant="compact"
				endCell={ <button type="button">None</button> }
			/>,
			{ bind: 'source', propType, setValue: jest.fn(), value: createVideoValue( 101 ) }
		);

		// Assert.
		const buttons = within( screen.getByRole( 'group', { name: 'Video' } ) ).getAllByRole( 'button' );

		expect( buttons ).toHaveLength( 4 );
		expect( buttons[ 3 ] ).toHaveAccessibleName( 'None' );
	} );

	it( 'should draw a muted preview faint and restore it on click instead of opening the library', () => {
		// Arrange.
		const onRestore = jest.fn();

		// Act.
		renderControl(
			<VideoMediaControl
				label="Video"
				controlVariant="compact"
				mutedPreview={ { label: 'Restore video', onRestore } }
			/>,
			{ bind: 'source', propType, setValue: jest.fn(), value: createVideoValue( 102 ) }
		);
		fireEvent.click( screen.getByRole( 'button', { name: 'Restore video' } ) );

		// Assert.
		expect( screen.getByLabelText( 'Video preview' ) ).toHaveStyle( { opacity: '0.4' } );
		expect( screen.queryByRole( 'button', { name: 'Select video' } ) ).not.toBeInTheDocument();
		expect( onRestore ).toHaveBeenCalledWith( true );
		expect( open ).not.toHaveBeenCalled();
	} );

	it( 'should preview the first frame of the selected video', () => {
		// Act.
		renderCompact( createVideoValue( 102 ) );

		// Assert.
		expect( screen.getByLabelText( 'Video preview' ) ).toHaveAttribute( 'src', VIDEO_URL );
	} );

	it( 'should preview a video inserted by URL', () => {
		// Act.
		renderCompact( createVideoUrlValue( 'https://example.com/clip.mp4' ) );

		// Assert.
		expect( screen.getByLabelText( 'Video preview' ) ).toHaveAttribute( 'src', 'https://example.com/clip.mp4' );
	} );

	it( 'should show only the play icon when there is no video', () => {
		// Act.
		renderCompact( null );

		// Assert.
		expect( screen.queryByLabelText( 'Video preview' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Select video' } ) ).toBeInTheDocument();
	} );

	it( 'should show a loader while the attachment is loading', () => {
		// Arrange.
		jest.mocked( useWpMediaAttachment ).mockReturnValue( { isFetching: true } as never );

		// Act.
		renderCompact( createVideoValue( 103 ) );

		// Assert.
		expect( screen.getByRole( 'progressbar' ) ).toBeInTheDocument();
		expect( screen.queryByLabelText( 'Video preview' ) ).not.toBeInTheDocument();
	} );

	it( 'should preview the inherited video when the element has no video of its own', () => {
		// Arrange.
		jest.mocked( useWpMediaAttachment ).mockImplementation(
			( id ) => ( id === 201 ? { data: { url: INHERITED_VIDEO_URL } } : {} ) as never
		);

		// Act.
		renderCompact( null, { placeholder: createVideoValue( 201 ) } );

		// Assert.
		expect( screen.getByLabelText( 'Video preview' ) ).toHaveAttribute( 'src', INHERITED_VIDEO_URL );
	} );

	it.each( [
		{ name: 'Select video', mode: 'browse' },
		{ name: 'Upload', mode: 'upload' },
		{ name: 'Insert URL', mode: 'url' },
	] )( 'should open the media frame in $mode mode from the $name cell', ( { name, mode } ) => {
		// Arrange.
		renderCompact( createVideoValue( 104 ) );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name } ) );

		// Assert.
		expect( open ).toHaveBeenCalledWith( expect.objectContaining( { mode } ) );
	} );

	it( 'should pass the current URL to the Insert URL frame', () => {
		// Arrange.
		renderCompact( createVideoUrlValue( 'https://example.com/clip.mp4' ) );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Insert URL' } ) );

		// Assert.
		expect( open ).toHaveBeenCalledWith( { mode: 'url', currentUrl: 'https://example.com/clip.mp4' } );
	} );

	it( 'should show the control actions (dynamic tags) when hovering the bar', async () => {
		// Arrange.
		const DynamicTagsAction = () => <button type="button">Dynamic tags</button>;

		renderControl(
			<ControlActionsProvider items={ [ { id: 'dynamic-tags', MenuItem: DynamicTagsAction } ] }>
				<VideoMediaControl label="Video" controlVariant="compact" />
			</ControlActionsProvider>,
			{ bind: 'source', propType, setValue: jest.fn(), value: createVideoValue( 105 ) }
		);

		// Act.
		fireEvent.mouseOver( screen.getByRole( 'button', { name: 'Select video' } ) );

		// Assert.
		expect( await screen.findByRole( 'button', { name: 'Dynamic tags' } ) ).toBeVisible();
	} );

	it( 'should render the replacement instead of the bar when a dynamic tag is set', () => {
		// Arrange.
		const DynamicTag = () => <span>Featured video</span>;
		const replacement = {
			component: DynamicTag,
			condition: ( { value }: { value: PropValue } ) =>
				( value as { $$type?: string } | null )?.$$type === 'dynamic',
		};

		// Act.
		renderControl(
			<ControlReplacementsProvider replacements={ [ replacement ] }>
				<VideoMediaControl label="Video" controlVariant="compact" />
			</ControlReplacementsProvider>,
			{
				bind: 'source',
				propType,
				setValue: jest.fn(),
				value: { $$type: 'dynamic', value: { name: 'featured-video', group: 'post' } },
			}
		);

		// Assert.
		expect( screen.getByText( 'Featured video' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'group', { name: 'Video' } ) ).not.toBeInTheDocument();
	} );

	it( 'should keep the default card when no variant is set', () => {
		// Act.
		renderControl( <VideoMediaControl label="Video" />, {
			bind: 'source',
			propType,
			setValue: jest.fn(),
			value: createVideoValue( 106 ),
		} );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Select' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Select video' } ) ).not.toBeInTheDocument();
		expect( screen.getByLabelText( 'Video preview' ) ).toHaveAttribute( 'src', VIDEO_URL );
	} );
} );
