import { urlPropTypeUtil, videoSrcPropTypeUtil } from '@elementor/editor-props';
import { useWpMediaAttachment, useWpMediaFrame } from '@elementor/wp-media';

import { useBoundProp } from '../bound-prop-context';

// Shared by the video card and the compact video control: the bound `video-src` value, its preview URL,
// and the media frame actions (choose, upload, insert URL).
export const useVideoMediaActions = () => {
	const { value, setValue, propType, placeholder } = useBoundProp( videoSrcPropTypeUtil );
	const { id, url } = value ?? {};

	const { data: attachment, isFetching } = useWpMediaAttachment( id?.value || null );
	const { data: placeholderAttachment } = useWpMediaAttachment( placeholder?.id?.value || null );
	const videoUrl = attachment?.url ?? url?.value ?? null;

	const defaultUrl = videoSrcPropTypeUtil.extract( propType.default ?? null )?.url?.value;
	const currentUrlForModal = url?.value && url.value !== defaultUrl ? url.value : undefined;

	const { open } = useWpMediaFrame( {
		mediaTypes: [ 'video' ],
		multiple: false,
		selected: id?.value || null,
		allowUrlImport: true,
		onSelect: ( selectedAttachment ) => {
			setValue( {
				id: {
					$$type: 'video-attachment-id',
					value: selectedAttachment.id,
				},
				url: null,
			} );
		},
		onSelectUrl: ( selectedUrl ) => {
			setValue( {
				id: null,
				url: urlPropTypeUtil.create( selectedUrl ),
			} );
		},
	} );

	return {
		videoUrl,
		// The video set on this element, otherwise the inherited one (e.g. on a component instance).
		previewUrl: videoUrl ?? placeholderAttachment?.url ?? placeholder?.url?.value ?? null,
		isFetching,
		onSelect: () => open( { mode: 'browse' } ),
		onUpload: () => open( { mode: 'upload' } ),
		onInsertUrl: () => open( { mode: 'url', currentUrl: currentUrlForModal } ),
	};
};
