import * as React from 'react';
import { createMockPropType, renderControl } from 'test-utils';
import { useCurrentUserCapabilities } from '@elementor/editor-current-user';
import { type UseQueryResult } from '@elementor/query';
import { type Attachment, useWpMediaAttachment, useWpMediaFrame } from '@elementor/wp-media';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { useUnfilteredFilesUpload, useUpdateUnfilteredFilesUpload } from '../../hooks/use-unfiltered-files-upload';
import { IconLibraryPopover } from '../icon-library/icon-library-popover';
import { resolveProviderIconPreviewSvg, useProviderIconSvg } from '../icon-library/icon-library-providers';
import { useFontAwesome7Catalog } from '../icon-library/use-font-awesome-7-catalog';
import { SvgMediaControl } from '../svg-media-control';
import { SVG_MEDIA_ACTION_GROUP_TEST_ID, SVG_MEDIA_CONTROL_CONTAINER_TEST_ID } from '../svg-media-overlay';

const SVG_CONTROL_LEFT = 72;
const SVG_CONTROL_WIDTH = 268;
const SVG_CONTROL_TOP = 40;
const SVG_CONTROL_HEIGHT = 140;
const MEDIA_ACTION_GROUP_TOP = 156;
const MEDIA_ACTION_GROUP_WIDTH = 192;
const MEDIA_ACTION_GROUP_HEIGHT = 28;

jest.mock( '../../hooks/use-unfiltered-files-upload' );
jest.mock( '../icon-library/icon-library-popover', () => ( {
	ICON_LIBRARY_POPOVER_WIDTH: 300,
	IconLibraryPopover: jest.fn( ( { onSelect, onClose } ) => (
		<button
			type="button"
			onClick={ () => {
				onSelect( { value: 'fa-solid fa-star', library: 'fa-solid' } );
				onClose();
			} }
		>
			Pick star
		</button>
	) ),
} ) );
jest.mock( '../icon-library/use-font-awesome-7-catalog', () => ( {
	useFontAwesome7Catalog: jest.fn( () => ( { data: [], isLoading: false } ) ),
} ) );
jest.mock( '../icon-library/icon-library-providers', () => ( {
	useIconLibraryProviderIcons: jest.fn( () => ( { data: [], isLoading: false } ) ),
	useProviderIconSvg: jest.fn( () => ( { data: null, isLoading: false } ) ),
	resolveProviderIconPreviewSvg: jest.fn(),
} ) );
jest.mock( '@elementor/wp-media', () => ( {
	useWpMediaAttachment: jest.fn(),
	useWpMediaFrame: jest.fn(),
} ) );
jest.mock( '@elementor/editor-current-user', () => ( {
	useCurrentUserCapabilities: jest.fn(),
} ) );

const propType = createMockPropType( {
	kind: 'object',
	key: 'image-src',
	shape: {
		id: createMockPropType( { kind: 'plain' } ),
		url: createMockPropType( { kind: 'plain' } ),
	},
} );

describe( 'SvgMediaControl', () => {
	beforeEach( () => {
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( resolveProviderIconPreviewSvg ).mockResolvedValue( null );
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: true } as UseQueryResult< boolean, Error > );
		jest.mocked( useUpdateUnfilteredFilesUpload ).mockReturnValue( {
			mutateAsync: jest.fn().mockResolvedValue( { data: { success: true } } ),
			isPending: false,
		} as never );
		jest.mocked( useCurrentUserCapabilities ).mockReturnValue( {
			canUser: jest.fn(),
			capabilities: [],
			isAdmin: true,
		} );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	it( 'should display svg', () => {
		// Arrange.
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {
			data: {
				id: 1,
				url: 'https://localhost/image.png',
			},
		} as never );

		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );

		const setValue = jest.fn();
		const value = {
			$$type: 'image-src',
			value: {
				id: 1,
			},
		};

		const props = { setValue, value, bind: 'src', propType };

		// Act.
		renderControl( <SvgMediaControl />, props );
		const control = screen.getByRole( 'img' );

		// Assert.
		expect( control ).toHaveAttribute( 'src', 'https://localhost/image.png' );
	} );

	it( 'should display the default svg placeholder when no value is set', () => {
		// Arrange.
		const defaultSvgUrl = 'https://localhost/default-svg.svg';
		const defaultSvg = {
			$$type: 'svg-src',
			value: {
				id: null,
				url: { $$type: 'url', value: defaultSvgUrl },
			},
		};
		const unionPropType = createMockPropType( {
			kind: 'union',
			default: defaultSvg,
			prop_types: {
				'svg-src': createMockPropType( {
					kind: 'object',
					key: 'svg-src',
					default: defaultSvg,
					shape: {
						id: createMockPropType( { kind: 'plain' } ),
						url: createMockPropType( { kind: 'plain' } ),
					},
				} ),
				icon: createMockPropType( { kind: 'object', key: 'icon' } ),
			},
		} );

		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );

		const props = { setValue: jest.fn(), value: null, bind: 'svg', propType: unionPropType };

		// Act.
		renderControl( <SvgMediaControl />, props );

		// Assert.
		expect( screen.getByRole( 'img' ) ).toHaveAttribute( 'src', defaultSvgUrl );
	} );

	it( 'should open media frame in upload mode when upload unfiltered files setting is enabled and clicking on upload', () => {
		// Arrange
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Upload' } ) );

		// Assert
		expect( open ).toHaveBeenCalledWith( { mode: 'upload' } );
	} );

	it( 'should open media frame in browse mode when upload unfiltered files setting is enabled and clicking on select svg', () => {
		// Arrange
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Select' } ) );

		// Assert
		expect( open ).toHaveBeenCalledWith( { mode: 'browse' } );
	} );

	it( 'should open media frame in browse mode when upload unfiltered files setting is disabled and clicking on select svg', () => {
		// Arrange
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: false } as UseQueryResult< boolean, Error > );
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Select' } ) );

		// Assert
		expect( open ).toHaveBeenCalledWith( { mode: 'browse' } );
	} );

	it( 'should open unfiltered modal when upload unfiltered files setting is disabled and clicking on upload', () => {
		// Arrange
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: false } as UseQueryResult< boolean, Error > );
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );
		jest.mocked( useUpdateUnfilteredFilesUpload ).mockReturnValue( {
			mutateAsync: jest.fn().mockResolvedValue( { data: { success: true } } ),
		} as never );

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Upload' } ) );

		// Assert
		expect( screen.getByText( 'Enable Unfiltered Uploads' ) ).toBeInTheDocument();
		expect( open ).not.toHaveBeenCalledWith( { mode: 'upload' } );
	} );

	it( 'should open media frame in upload mode when enabling unfiltered files upload and clicking on enable', async () => {
		// Arrange
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: false } as UseQueryResult< boolean, Error > );

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Upload' } ) );

		// Act
		fireEvent.click( screen.getByText( 'Enable' ) );

		// Assert
		await waitFor( () => expect( open ).toHaveBeenCalledWith( { mode: 'upload' } ) );
	} );

	it( 'should show error modal when enabling unfiltered files upload and clicking on enable, and enable returns success false', async () => {
		// Arrange
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: false } as UseQueryResult< boolean, Error > );
		jest.mocked( useUpdateUnfilteredFilesUpload ).mockReturnValue( {
			mutateAsync: jest.fn().mockResolvedValue( { data: { success: false } } ),
			isPending: false,
		} as never );

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Upload' } ) );

		// Act
		fireEvent.click( screen.getByText( 'Enable' ) );

		// Assert
		await screen.findByText( /You can try again/, {}, { timeout: 1000 } );
		expect( open ).not.toHaveBeenCalled();
	} );

	it( 'should show error modal when enabling unfiltered files upload and clicking on enable, and enable throws error', async () => {
		// Arrange
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: false } as UseQueryResult< boolean, Error > );
		jest.mocked( useUpdateUnfilteredFilesUpload ).mockReturnValue( {
			mutateAsync: jest.fn().mockRejectedValue( new DOMException() ),
			isPending: false,
		} as never );

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		renderControl( <SvgMediaControl />, props );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Upload' } ) );
		fireEvent.click( screen.getByText( 'Enable' ) );

		// Assert
		expect( await screen.findByText( /You can try again/, {}, { timeout: 3000 } ) ).toBeInTheDocument();
		expect( open ).not.toHaveBeenCalled();
	} );

	it( 'should always show the icon library button', () => {
		// Arrange
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Icon library' } ) ).toBeInTheDocument();
	} );

	it( 'should open the icon library popover when clicking on icon library', () => {
		// Arrange
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		mockSvgControlLayout();

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon library' } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Pick star' } ) ).toBeInTheDocument();
	} );

	it( 'should open the icon library at the control start and width', () => {
		// Arrange
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		mockSvgControlLayout();

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon library' } ) );

		// Assert
		expect( jest.mocked( IconLibraryPopover ).mock.calls[ 0 ][ 0 ] ).toEqual(
			expect.objectContaining( { width: SVG_CONTROL_WIDTH } )
		);
	} );

	it( 'should persist a font icon when one is selected from the icon library', () => {
		// Arrange
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		mockSvgControlLayout();
		const setValue = jest.fn();
		const props = { setValue, value: {}, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon library' } ) );
		fireEvent.click( screen.getByRole( 'button', { name: 'Pick star' } ) );

		// Assert
		expect( setValue ).toHaveBeenCalledWith(
			expect.objectContaining( {
				$$type: 'icon',
				value: {
					value: expect.objectContaining( { $$type: 'string', value: 'fa-solid fa-star' } ),
					library: expect.objectContaining( { $$type: 'string', value: 'fa-solid' } ),
				},
			} )
		);
		expect( screen.queryByRole( 'button', { name: 'Pick star' } ) ).not.toBeInTheDocument();
	} );

	it( 'should preview a selected font icon in the card', () => {
		// Arrange
		const starPath = 'M0 0h100v100H0z';
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		jest.mocked( useFontAwesome7Catalog ).mockReturnValue( {
			data: [
				{
					id: 'fa-solid:star',
					name: 'star',
					label: 'star',
					library: 'fa-solid',
					value: 'fa-solid fa-star',
					aliases: [],
					width: 576,
					height: 512,
					paths: [ starPath ],
				},
			],
			isLoading: false,
		} as never );

		const props = {
			setValue: jest.fn(),
			bind: 'svg',
			propType,
			value: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'fas fa-star' },
					library: { $$type: 'string', value: 'fa-solid' },
				},
			},
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		const preview = screen.getByLabelText( 'Preview icon' );
		expect( preview ).toHaveAttribute( 'fill', '#000000' );
		expect( preview ).toContainHTML( `d="${ starPath }"` );
	} );

	it( 'should preview the inherited font icon (from placeholder) when there is no own value (M2)', () => {
		// Arrange
		const starPath = 'M0 0h100v100H0z';
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		jest.mocked( useFontAwesome7Catalog ).mockReturnValue( {
			data: [
				{
					id: 'fa-solid:star',
					name: 'star',
					label: 'star',
					library: 'fa-solid',
					value: 'fa-solid fa-star',
					aliases: [],
					width: 576,
					height: 512,
					paths: [ starPath ],
				},
			],
			isLoading: false,
		} as never );

		const props = {
			setValue: jest.fn(),
			bind: 'svg',
			propType,
			value: null,
			placeholder: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'fas fa-star' },
					library: { $$type: 'string', value: 'fa-solid' },
				},
			},
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		const preview = screen.getByLabelText( 'Preview icon' );
		expect( preview ).toHaveAttribute( 'fill', '#000000' );
		expect( preview ).toContainHTML( `d="${ starPath }"` );
	} );

	it( 'should write the selected attachment as the own value, not the bound placeholder', () => {
		// Arrange
		const inheritedSvgUrl = 'https://localhost/inherited.svg';
		const selectedUrl = 'https://localhost/selected.svg';
		const selectedId = 42;
		const setValue = jest.fn();

		jest.mocked( useWpMediaFrame ).mockImplementation( ( options ) => ( {
			open: () => {
				const selectedAttachment = { id: selectedId, url: selectedUrl } as Attachment;
				( options.onSelect as ( value: Attachment ) => void )( selectedAttachment );
			},
		} ) );

		const props = {
			setValue,
			value: null,
			placeholder: {
				$$type: 'svg-src',
				value: {
					id: null,
					url: { $$type: 'url', value: inheritedSvgUrl },
				},
			},
			bind: 'svg',
			propType,
		};

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Select' } ) );

		// Assert
		expect( setValue ).toHaveBeenCalledWith(
			expect.objectContaining( {
				$$type: 'svg-src',
				value: expect.objectContaining( {
					id: expect.objectContaining( { $$type: 'image-attachment-id', value: selectedId } ),
					url: expect.objectContaining( { $$type: 'url', value: selectedUrl } ),
				} ),
			} )
		);
	} );

	it( 'should write the selected icon as the own value when a placeholder is bound, not persist the placeholder', () => {
		// Arrange
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		mockSvgControlLayout();
		const setValue = jest.fn();
		const props = {
			setValue,
			value: null,
			placeholder: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'fas fa-star' },
					library: { $$type: 'string', value: 'fa-solid' },
				},
			},
			bind: 'svg',
			propType,
		};

		// Act
		renderControl( <SvgMediaControl />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon library' } ) );
		fireEvent.click( screen.getByRole( 'button', { name: 'Pick star' } ) );

		// Assert
		expect( setValue ).toHaveBeenCalledWith(
			expect.objectContaining( {
				$$type: 'icon',
				value: expect.objectContaining( {
					value: expect.objectContaining( { $$type: 'string', value: 'fa-solid fa-star' } ),
				} ),
			} )
		);
	} );

	it( 'should not preview a bound placeholder when no placeholder is provided (normal editing panel)', () => {
		// Arrange
		const inheritedSvgUrl = 'https://localhost/inherited.svg';
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );

		const props = { setValue: jest.fn(), value: null, bind: 'svg', propType };

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		const preview = screen.queryByRole( 'img' );
		if ( preview ) {
			expect( preview ).not.toHaveAttribute( 'src', inheritedSvgUrl );
		}
	} );

	it( 'should preview the inherited SVG (from placeholder) when there is no own value (M2)', () => {
		// Arrange
		const inheritedSvgUrl = 'https://localhost/inherited.svg';
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );

		const props = {
			setValue: jest.fn(),
			value: null,
			placeholder: {
				$$type: 'svg-src',
				value: {
					id: null,
					url: { $$type: 'url', value: inheritedSvgUrl },
				},
			},
			bind: 'svg',
			propType,
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( screen.getByRole( 'img' ) ).toHaveAttribute( 'src', inheritedSvgUrl );
	} );

	it( 'should preview the inherited SVG (from placeholder) when own value is undefined', () => {
		// Arrange
		const inheritedSvgUrl = 'https://localhost/inherited.svg';
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );

		const props = {
			setValue: jest.fn(),
			value: undefined,
			placeholder: {
				$$type: 'svg-src',
				value: {
					id: null,
					url: { $$type: 'url', value: inheritedSvgUrl },
				},
			},
			bind: 'svg',
			propType,
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( screen.getByRole( 'img' ) ).toHaveAttribute( 'src', inheritedSvgUrl );
	} );

	it( 'should preview only the own SVG value when it exists, ignoring an unrelated icon placeholder (M2 fix round 1)', () => {
		// Arrange
		const ownSvgUrl = 'https://localhost/own.svg';
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );

		const props = {
			setValue: jest.fn(),
			value: {
				$$type: 'svg-src',
				value: {
					id: null,
					url: { $$type: 'url', value: ownSvgUrl },
				},
			},
			placeholder: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'fas fa-star' },
					library: { $$type: 'string', value: 'fa-solid' },
				},
			},
			bind: 'svg',
			propType,
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( screen.getByRole( 'img' ) ).toHaveAttribute( 'src', ownSvgUrl );
		expect( screen.queryByLabelText( 'Preview icon' ) ).not.toBeInTheDocument();
	} );

	it( 'should keep an icon preview placeholder when the catalog does not contain the icon', () => {
		// Arrange
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		jest.mocked( useFontAwesome7Catalog ).mockReturnValue( {
			data: [],
			isLoading: false,
		} as never );

		const props = {
			setValue: jest.fn(),
			bind: 'svg',
			propType,
			value: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'fas fa-star' },
					library: { $$type: 'string', value: 'fa-solid' },
				},
			},
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( screen.queryByLabelText( 'Preview icon' ) ).not.toBeInTheDocument();
		expect( screen.queryByAltText( 'Preview SVG' ) ).not.toBeInTheDocument();
	} );

	it.each( [
		[ 'list marker', 'fa-solid fa-circle' ],
		[ 'carousel previous arrow', 'fa-solid fa-chevron-left' ],
		[ 'carousel next arrow', 'fa-solid fa-chevron-right' ],
	] )( 'should preview the default %s icon value without a broken image', async ( _name, iconValue ) => {
		// Arrange
		jest.mocked( resolveProviderIconPreviewSvg ).mockResolvedValue(
			'<svg viewBox="0 0 10 10"><path d="M0 0h10v10H0z"/></svg>'
		);
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		jest.mocked( useFontAwesome7Catalog ).mockReturnValue( { data: [], isLoading: false } as never );

		const props = {
			setValue: jest.fn(),
			bind: 'svg',
			propType,
			value: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: iconValue },
					library: { $$type: 'string', value: 'fa-solid' },
				},
			},
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( await screen.findByLabelText( 'Preview icon' ) ).toBeInTheDocument();
		expect( screen.queryByAltText( 'Preview SVG' ) ).not.toBeInTheDocument();
	} );

	it( 'should preview a saved custom icon that only a provider can resolve, when the catalog does not list it', () => {
		// Arrange
		const customPath = 'M0 0H100V100H0Z';
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		jest.mocked( useFontAwesome7Catalog ).mockReturnValue( { data: [], isLoading: false } as never );
		jest.mocked( useProviderIconSvg ).mockReturnValue( {
			data: `<svg viewBox="0 0 100 100"><path d="${ customPath }"></path></svg>`,
			isLoading: false,
		} as never );

		const props = {
			setValue: jest.fn(),
			bind: 'svg',
			propType,
			value: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'icon icon-emo-surprised' },
					library: { $$type: 'string', value: 'my-icons' },
				},
			},
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( screen.getByLabelText( 'Preview icon' ) ).toContainHTML( `d="${ customPath }"` );
	} );

	it( 'should look the saved icon up through the provider only after the catalog finished without it', () => {
		// Arrange
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		jest.mocked( useFontAwesome7Catalog ).mockReturnValue( { data: [], isLoading: false } as never );
		jest.mocked( useProviderIconSvg ).mockReturnValue( { data: null, isLoading: false } as never );

		const props = {
			setValue: jest.fn(),
			bind: 'svg',
			propType,
			value: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'icon icon-emo-surprised' },
					library: { $$type: 'string', value: 'my-icons' },
				},
			},
		};

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		expect( useProviderIconSvg ).toHaveBeenCalledWith( 'my-icons', 'icon icon-emo-surprised', true );
	} );

	it( 'should render compact variant with no icon upload and library segments', () => {
		// Arrange.
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );

		// Assert.
		expect( screen.getByRole( 'group', { name: 'Icon' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'group', { name: 'SVG' } ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'None' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Upload SVG' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Icon Library' } ) ).toBeInTheDocument();
	} );

	it( 'should clear the union value when clicking no icon in the compact variant', () => {
		// Arrange.
		const setValue = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = {
			setValue,
			value: {
				$$type: 'icon',
				value: {
					value: { $$type: 'string', value: 'fa-solid fa-star' },
					library: { $$type: 'string', value: 'fa-solid' },
				},
			},
			bind: 'svg',
			propType,
		};

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'None' } ) );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( null );
	} );

	it( 'should store an explicit none value when clicking None and the union supports it', () => {
		// Arrange.
		const setValue = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = { setValue, value: null, bind: 'svg', propType: createNoneSupportingUnionPropType() };

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'None' } ) );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( { $$type: 'string', value: 'none' } );
	} );

	it( 'should show None as active and the default icon unselected when the stored value is none', () => {
		// Arrange.
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = {
			setValue: jest.fn(),
			value: { $$type: 'string', value: 'none' },
			bind: 'svg',
			propType: createNoneSupportingUnionPropType(),
		};

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Preview SVG' } ) ).toHaveAttribute( 'src', NONE_UNION_DEFAULT_URL );
		expect( screen.getByRole( 'button', { name: 'None' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( screen.getByRole( 'button', { name: 'Icon Library' } ) ).toHaveAttribute( 'aria-pressed', 'false' );
	} );

	it( 'should restore the default when clicking the icon segment while None is on', () => {
		// Arrange.
		const setValue = jest.fn();
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = {
			setValue,
			value: { $$type: 'string', value: 'none' },
			bind: 'svg',
			propType: createNoneSupportingUnionPropType(),
		};

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon Library' } ) );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( null );
		expect( screen.queryByRole( 'button', { name: 'Pick star' } ) ).not.toBeInTheDocument();
	} );

	it( 'should restore the previously picked icon after None', () => {
		// Arrange.
		const setValue = jest.fn();
		const pickedSvg = {
			$$type: 'svg-src',
			value: {
				id: null,
				url: { $$type: 'url', value: 'https://localhost/picked.svg' },
			},
		};
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const nonePropType = createNoneSupportingUnionPropType();
		const { rerender } = renderControl( <SvgMediaControl controlVariant="compact" />, {
			setValue,
			value: pickedSvg,
			bind: 'svg',
			propType: nonePropType,
		} );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'None' } ) );
		rerender( <SvgMediaControl controlVariant="compact" />, {
			value: { svg: { $$type: 'string', value: 'none' } },
		} );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Preview SVG' } ) ).toHaveAttribute(
			'src',
			'https://localhost/picked.svg'
		);

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon Library' } ) );

		// Assert.
		expect( setValue ).toHaveBeenLastCalledWith( pickedSvg );
	} );

	it( 'should treat a null value as the default (None off, default preview) in the compact variant', () => {
		// Arrange.
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = { setValue: jest.fn(), value: null, bind: 'svg', propType: createNoneSupportingUnionPropType() };

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Preview SVG' } ) ).toHaveAttribute( 'src', NONE_UNION_DEFAULT_URL );
		expect( screen.getByRole( 'button', { name: 'None' } ) ).toHaveAttribute( 'aria-pressed', 'false' );
		expect( screen.getByRole( 'button', { name: 'Icon Library' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	} );

	it( 'should preview the inherited placeholder in the compact variant when the union value is unset', () => {
		// Arrange.
		const inheritedSvgUrl = 'https://localhost/inherited.svg';
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = {
			setValue: jest.fn(),
			value: undefined,
			placeholder: {
				$$type: 'svg-src',
				value: {
					id: null,
					url: { $$type: 'url', value: inheritedSvgUrl },
				},
			},
			bind: 'svg',
			propType,
		};

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Preview SVG' } ) ).toHaveAttribute( 'src', inheritedSvgUrl );
		expect( screen.getByRole( 'button', { name: 'None' } ) ).toHaveAttribute( 'aria-pressed', 'false' );
	} );

	it( 'should preview the widget default svg in the compact variant when the union schema default is unwrapped', () => {
		// Arrange.
		const defaultSvgUrl = 'https://localhost/default-widget.svg';
		const defaultInner = {
			id: null,
			url: { $$type: 'url', value: defaultSvgUrl },
		};
		const unionPropType = createMockPropType( {
			kind: 'union',
			default: defaultInner,
			prop_types: {
				'svg-src': createMockPropType( {
					kind: 'object',
					key: 'svg-src',
					// Unwrapped on purpose: mirrors how PHP can serialize the inner svg-src default.
					default: defaultInner as never,
					shape: {
						id: createMockPropType( { kind: 'plain' } ),
						url: createMockPropType( { kind: 'plain' } ),
					},
				} ),
				icon: createMockPropType( { kind: 'object', key: 'icon' } ),
			},
		} );
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = {
			setValue: jest.fn(),
			value: undefined,
			bind: 'svg',
			propType: unionPropType,
		};

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Preview SVG' } ) ).toHaveAttribute( 'src', defaultSvgUrl );
		expect( screen.getByRole( 'button', { name: 'None' } ) ).toHaveAttribute( 'aria-pressed', 'false' );
		expect( screen.getByRole( 'button', { name: 'Icon Library' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	} );

	it( 'should preview the widget default svg in the compact variant when the union value is unset', () => {
		// Arrange.
		const defaultSvgUrl = 'https://localhost/default-widget.svg';
		const defaultSvg = {
			$$type: 'svg-src',
			value: {
				id: null,
				url: { $$type: 'url', value: defaultSvgUrl },
			},
		};
		const unionPropType = createMockPropType( {
			kind: 'union',
			default: defaultSvg,
			prop_types: {
				'svg-src': createMockPropType( {
					kind: 'object',
					key: 'svg-src',
					default: defaultSvg,
					shape: {
						id: createMockPropType( { kind: 'plain' } ),
						url: createMockPropType( { kind: 'plain' } ),
					},
				} ),
				icon: createMockPropType( { kind: 'object', key: 'icon' } ),
			},
		} );
		jest.mocked( useWpMediaAttachment ).mockReturnValue( {} as never );
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		const props = {
			setValue: jest.fn(),
			value: undefined,
			bind: 'svg',
			propType: unionPropType,
		};

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Preview SVG' } ) ).toHaveAttribute( 'src', defaultSvgUrl );
		expect( screen.getByRole( 'button', { name: 'None' } ) ).toHaveAttribute( 'aria-pressed', 'false' );
		expect( screen.getByRole( 'button', { name: 'Icon Library' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	} );

	it( 'should open the icon library from the compact preview segment', () => {
		// Arrange.
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		mockSvgControlLayout();

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon Library' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Pick star' } ) ).toBeInTheDocument();
	} );

	it( 'should open the compact icon library at the standard popover width', () => {
		// Arrange.
		const COMPACT_COLUMN_WIDTH = 90;
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open: jest.fn() } );
		jest.spyOn( HTMLElement.prototype, 'getBoundingClientRect' ).mockImplementation( function (
			this: HTMLElement
		) {
			const testId = this.getAttribute( 'data-testid' );

			if ( testId === SVG_MEDIA_CONTROL_CONTAINER_TEST_ID ) {
				return {
					x: SVG_CONTROL_LEFT,
					y: SVG_CONTROL_TOP,
					top: SVG_CONTROL_TOP,
					left: SVG_CONTROL_LEFT,
					right: SVG_CONTROL_LEFT + COMPACT_COLUMN_WIDTH,
					bottom: SVG_CONTROL_TOP + 32,
					width: COMPACT_COLUMN_WIDTH,
					height: 32,
					toJSON: () => ( {} ),
				} as DOMRect;
			}

			return {
				x: 0,
				y: 0,
				top: SVG_CONTROL_TOP,
				left: SVG_CONTROL_LEFT,
				right: 100,
				bottom: 100,
				width: 100,
				height: 32,
				toJSON: () => ( {} ),
			} as DOMRect;
		} );
		jest.mocked( IconLibraryPopover ).mockClear();

		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };

		// Act.
		renderControl( <SvgMediaControl controlVariant="compact" />, props );
		fireEvent.click( screen.getByRole( 'button', { name: 'Icon Library' } ) );

		// Assert.
		expect( jest.mocked( IconLibraryPopover ) ).toHaveBeenCalledWith(
			expect.objectContaining( { width: 300 } ),
			expect.anything()
		);
	} );

	it( 'should show infotip on hover for user without admin permissions', async () => {
		// Arrange
		const open = jest.fn();
		jest.mocked( useWpMediaFrame ).mockReturnValue( { open } );
		jest.mocked( useUnfilteredFilesUpload ).mockReturnValue( { data: false } as UseQueryResult< boolean, Error > );
		const props = { setValue: jest.fn(), value: {}, bind: 'svg', propType };
		jest.mocked( useCurrentUserCapabilities ).mockReturnValue( {
			canUser: jest.fn(),
			capabilities: [],
			isAdmin: false,
		} );

		// Act
		renderControl( <SvgMediaControl />, props );

		// Assert
		const uploadButton = screen.getByRole( 'button', { name: 'Upload' } );
		fireEvent.mouseEnter( uploadButton );
		expect(
			await screen.findByText( /ask the site administrator to enable unfiltered/, {}, { timeout: 3000 } )
		).toBeInTheDocument();
	} );
} );

function mockSvgControlLayout() {
	jest.spyOn( HTMLElement.prototype, 'getBoundingClientRect' ).mockImplementation( function ( this: HTMLElement ) {
		const testId = this.getAttribute( 'data-testid' );

		if ( testId === SVG_MEDIA_CONTROL_CONTAINER_TEST_ID ) {
			return {
				x: SVG_CONTROL_LEFT,
				y: SVG_CONTROL_TOP,
				top: SVG_CONTROL_TOP,
				left: SVG_CONTROL_LEFT,
				right: SVG_CONTROL_LEFT + SVG_CONTROL_WIDTH,
				bottom: SVG_CONTROL_TOP + SVG_CONTROL_HEIGHT,
				width: SVG_CONTROL_WIDTH,
				height: SVG_CONTROL_HEIGHT,
				toJSON: () => ( {} ),
			};
		}

		if ( testId === SVG_MEDIA_ACTION_GROUP_TEST_ID ) {
			return {
				x: SVG_CONTROL_LEFT,
				y: MEDIA_ACTION_GROUP_TOP,
				top: MEDIA_ACTION_GROUP_TOP,
				left: SVG_CONTROL_LEFT,
				right: SVG_CONTROL_LEFT + MEDIA_ACTION_GROUP_WIDTH,
				bottom: MEDIA_ACTION_GROUP_TOP + MEDIA_ACTION_GROUP_HEIGHT,
				width: MEDIA_ACTION_GROUP_WIDTH,
				height: MEDIA_ACTION_GROUP_HEIGHT,
				toJSON: () => ( {} ),
			};
		}

		return {
			x: 0,
			y: 0,
			top: 0,
			left: 0,
			right: 0,
			bottom: 0,
			width: 0,
			height: 0,
			toJSON: () => ( {} ),
		};
	} );
}

const NONE_UNION_DEFAULT_URL = 'https://localhost/default-widget.svg';

function createNoneSupportingUnionPropType() {
	const defaultSvg = {
		$$type: 'svg-src',
		value: {
			id: null,
			url: { $$type: 'url', value: NONE_UNION_DEFAULT_URL },
		},
	};

	return createMockPropType( {
		kind: 'union',
		default: defaultSvg,
		prop_types: {
			'svg-src': createMockPropType( {
				kind: 'object',
				key: 'svg-src',
				default: defaultSvg,
				shape: {
					id: createMockPropType( { kind: 'plain' } ),
					url: createMockPropType( { kind: 'plain' } ),
				},
			} ),
			icon: createMockPropType( { kind: 'object', key: 'icon' } ),
			string: createMockPropType( { kind: 'plain', key: 'string', settings: { enum: [ 'none' ] } } ),
		},
	} );
}
