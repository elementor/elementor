function AtomicLoader() {
	return (
		<div className="e-atomic-loader" role="status" aria-label={ __( 'Loading', 'elementor' ) }>
			<div className="e-atomic-loader__mark" aria-hidden="true">
				<svg className="e-atomic-ring e-atomic-loader__ring" viewBox="0 0 100 100" focusable="false" aria-hidden="true">
					<circle className="e-atomic-ring__track" cx="50" cy="50" r="48" pathLength="1" />
					<circle className="e-atomic-ring__arc e-atomic-ring__arc--soft" cx="50" cy="50" r="48" pathLength="1" />
					<circle className="e-atomic-ring__arc" cx="50" cy="50" r="48" pathLength="1" />
				</svg>
				<div className="e-atomic-loader__glyph">
					<span className="e-atomic-loader__bar" />
					<span className="e-atomic-loader__bar" />
					<span className="e-atomic-loader__bar" />
					<span className="e-atomic-loader__bar" />
				</div>
			</div>
		</div>
	);
}

export default function ElementorLoading( props ) {
	// Editor V4 (atomic) users get the ring loader everywhere; everyone else keeps the legacy one.
	if ( window.elementorAppConfig?.is_editor_v4 ) {
		return (
			<div className="elementor-loading">
				<AtomicLoader />
			</div>
		);
	}

	return (
		<div className="elementor-loading">
			<div className="elementor-loader-wrapper">
				<div className="elementor-loader">
					<div className="elementor-loader-boxes">
						<div className="elementor-loader-box" />
						<div className="elementor-loader-box" />
						<div className="elementor-loader-box" />
						<div className="elementor-loader-box" />
					</div>
				</div>
				<div className="elementor-loading-title">{ props.loadingText }</div>
			</div>
		</div>
	);
}

ElementorLoading.propTypes = {
	loadingText: PropTypes.string,
};

ElementorLoading.defaultProps = {
	loadingText: __( 'Loading', 'elementor' ),
};
