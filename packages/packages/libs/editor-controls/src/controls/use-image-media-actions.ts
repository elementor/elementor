import { imageSrcPropTypeUtil, stringPropTypeUtil, urlPropTypeUtil } from '@elementor/editor-props';
import { type MediaType, useWpMediaAttachment, useWpMediaFrame } from '@elementor/wp-media';

import { useBoundProp } from '../bound-prop-context';

type UseImageMediaActionsArgs = {
	mediaTypes?: MediaType[];
};

// Shared by the image card and the compact image control: the bound `image-src` value, its preview URL,
// and the media frame actions (choose, upload, insert URL).
export const useImageMediaActions = ( { mediaTypes }: UseImageMediaActionsArgs = {} ) => {
	const { value, setValue, propType, placeholder } = useBoundProp( imageSrcPropTypeUtil );
	const { id, url } = value ?? {};

	const { data: attachment, isFetching } = useWpMediaAttachment( id?.value || null );
	const { data: placeholderAttachment } = useWpMediaAttachment( placeholder?.id?.value || null );
	const src = attachment?.url ?? url?.value ?? placeholderAttachment?.url ?? null;

	const defaultUrl = imageSrcPropTypeUtil.extract( propType.default ?? null )?.url?.value;
	const currentUrlForModal = url?.value && url.value !== defaultUrl ? url.value : undefined;
	const currentAltForModal = ( value as { alt?: { value?: string } | null } | null | undefined )?.alt?.value;

	const { open } = useWpMediaFrame( {
		mediaTypes: mediaTypes ?? [ 'image' ],
		multiple: false,
		selected: id?.value || null,
		allowUrlImport: true,
		onSelect: ( selectedAttachment ) => {
			setValue( {
				id: {
					$$type: 'image-attachment-id',
					value: selectedAttachment.id,
				},
				url: null,
			} );
		},
		onSelectUrl: ( selectedUrl, alt ) => {
			setValue( {
				id: null,
				url: urlPropTypeUtil.create( selectedUrl ),
				alt: alt ? stringPropTypeUtil.create( alt ) : null,
			} );
		},
	} );

	return {
		src,
		isFetching,
		isDynamic: Boolean( propType.meta.isDynamic ),
		onSelect: () => open( { mode: 'browse' } ),
		onUpload: () => open( { mode: 'upload' } ),
		onInsertUrl: () => open( { mode: 'url', currentUrl: currentUrlForModal, currentAlt: currentAltForModal } ),
	};
};
