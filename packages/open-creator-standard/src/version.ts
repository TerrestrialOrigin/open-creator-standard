/** The version of the Open Creator Standard this package implements. */
export const SPEC_VERSION = '0.2.0';

/** The `major.minor` series this package reads. Any `0.2.<patch>` record is accepted. */
export const SUPPORTED_SPEC_SERIES = '0.2';

/** Matches every version string in the supported series: `0.2.0`, `0.2.1`, … */
export const SPEC_VERSION_PATTERN = /^0\.2\.(?:0|[1-9][0-9]{0,5})$/;
