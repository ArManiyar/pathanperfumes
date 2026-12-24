isnet-w8.onnx finds the product in a photo so the admin panel can put it on the shop's backdrop.
It is downloaded only by the admin panel, the first time a perfume photo is added, and kept by the browser after that.

Model: IS-Net (isnet-general-use), from https://github.com/xuebinqin/DIS, licensed Apache-2.0.
Changed here: the convolution weights are stored as 8-bit numbers and unused outputs were removed, which makes the file
four times smaller with the same result.
If you replace it, give the new file a new name: browsers keep the old one under the old name.
