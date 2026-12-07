// HEVC with alpha at a set bitrate (avconvert's alpha presets only go to "highest quality", 1.1 MB for the 224 px
// beam logo). Used by make-beam-logo.py.
//
//     swift scripts/hevc-alpha.swift <ProRes 4444 master.mov> <out.mov> <bits per second>
import AVFoundation
import VideoToolbox

let args = CommandLine.arguments
let source = AVURLAsset(url: URL(fileURLWithPath: args[1]))
let output = URL(fileURLWithPath: args[2])
let bitrate = Int(args[3])!
try? FileManager.default.removeItem(at: output)

let track = try await source.loadTracks(withMediaType: .video)[0]
let size = try await track.load(.naturalSize)
let fps = try await track.load(.nominalFrameRate)

let reader = try AVAssetReader(asset: source)
let readOut = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
reader.add(readOut)

let writer = try AVAssetWriter(outputURL: output, fileType: .mov)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.hevcWithAlpha,
  AVVideoWidthKey: size.width,
  AVVideoHeightKey: size.height,
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: bitrate,
    AVVideoExpectedSourceFrameRateKey: fps,
    AVVideoMaxKeyFrameIntervalKey: Int(fps) * 2,
    kVTCompressionPropertyKey_TargetQualityForAlpha as String: 0.9,
  ],
])
input.expectsMediaDataInRealTime = false
writer.add(input)

reader.startReading()
writer.startWriting()
writer.startSession(atSourceTime: .zero)
var frames = 0
while let sample = readOut.copyNextSampleBuffer() {
  while !input.isReadyForMoreMediaData { try await Task.sleep(nanoseconds: 1_000_000) }
  input.append(sample)
  frames += 1
}
input.markAsFinished()
await writer.finishWriting()
if writer.status != .completed { fatalError("\(writer.error!)") }
print("wrote \(frames) frames to \(args[2])")
